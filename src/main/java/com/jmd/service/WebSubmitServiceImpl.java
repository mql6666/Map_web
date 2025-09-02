package com.jmd.service;

import com.jmd.entity.TaskCreateEntity;
import com.jmd.entity.TaskStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.ArrayList;

@Service
public class WebSubmitServiceImpl implements WebSubmitService {
    private static final Logger logger = LoggerFactory.getLogger(WebSubmitServiceImpl.class);
    
    private final ExecutorService executorService = Executors.newFixedThreadPool(4);
    private final List<TaskStatus> taskStatuses = new ArrayList<>();
    private final AtomicInteger taskIdGenerator = new AtomicInteger(1);
    private final Map<String, Future<?>> runningTasks = new ConcurrentHashMap<>();
    private final MapDownloadService downloadService = new MapDownloadService();

    @PostConstruct
    public void init() {
        logger.info("WebSubmitService initialized");
    }

    @Override
    public String blockDownload(TaskCreateEntity entity) {
        String taskId = "TASK_" + taskIdGenerator.getAndIncrement();
        logger.info("Creating block download task: {} for entity: {}", taskId, entity);
        
        // 添加更多日志信息
        logger.info("Task parameters - MapType: {}, SavePath: {}, MinLat: {}, MaxLat: {}, MinLng: {}, MaxLng: {}, MinZoom: {}, MaxZoom: {}",
                   entity.getMapType(), entity.getSavePath(), entity.getMinLat(), entity.getMaxLat(), 
                   entity.getMinLng(), entity.getMaxLng(), entity.getMinZoom(), entity.getMaxZoom());
        
        TaskStatus status = new TaskStatus(taskId, "BLOCK_DOWNLOAD", "PENDING", 0.0, entity);
        taskStatuses.add(status);
        
        DownloadTask downloadTask = new DownloadTask(taskId, entity, status);
        Future<?> future = executorService.submit(downloadTask);
        runningTasks.put(taskId, future);
        
        logger.info("Block download task submitted: {}", taskId);
        return taskId;
    }

    @Override
    public String worldDownload(TaskCreateEntity entity) {
        String taskId = "TASK_" + taskIdGenerator.getAndIncrement();
        logger.info("Creating world download task: {} for entity: {}", taskId, entity);
        
        TaskStatus status = new TaskStatus(taskId, "WORLD_DOWNLOAD", "PENDING", 0.0, entity);
        taskStatuses.add(status);
        
        DownloadTask downloadTask = new DownloadTask(taskId, entity, status);
        Future<?> future = executorService.submit(downloadTask);
        runningTasks.put(taskId, future);
        
        logger.info("World download task submitted: {}", taskId);
        return taskId;
    }

    @Override
    public List<TaskStatus> getTaskStatuses() {
        return taskStatuses;
    }

    @Override
    public void cancelTask(String taskId) {
        logger.info("Cancelling task: {}", taskId);
        
        Future<?> future = runningTasks.remove(taskId);
        if (future != null) {
            future.cancel(true);
        }
        
        taskStatuses.stream()
                .filter(status -> status.getTaskId().equals(taskId))
                .findFirst()
                .ifPresent(status -> {
                    status.setStatus("CANCELLED");
                    logger.info("Task cancelled: {}", taskId);
                });
    }

    @Override
    public void pauseTask(String taskId) {
        logger.info("Pausing task: {} - Note: pause functionality requires task restart", taskId);
        taskStatuses.stream()
                .filter(status -> status.getTaskId().equals(taskId))
                .findFirst()
                .ifPresent(status -> {
                    status.setStatus("PAUSED");
                    logger.info("Task paused: {}", taskId);
                });
    }

    @Override
    public void resumeTask(String taskId) {
        logger.info("Resuming task: {}", taskId);
        taskStatuses.stream()
                .filter(status -> status.getTaskId().equals(taskId))
                .findFirst()
                .ifPresent(status -> {
                    if ("PAUSED".equals(status.getStatus())) {
                        // 重新开始任务
                        DownloadTask downloadTask = new DownloadTask(taskId, status.getEntity(), status);
                        Future<?> future = executorService.submit(downloadTask);
                        runningTasks.put(taskId, future);
                        logger.info("Task resumed: {}", taskId);
                    }
                });
    }

    private class DownloadTask implements Callable<Void> {
        private final String taskId;
        private final TaskCreateEntity entity;
        private final TaskStatus status;

        public DownloadTask(String taskId, TaskCreateEntity entity, TaskStatus status) {
            this.taskId = taskId;
            this.entity = entity;
            this.status = status;
        }

        @Override
        public Void call() throws Exception {
            try {
                logger.info("Starting download task: {}", taskId);
                
                // 验证配置
                if (!validateConfig(entity)) {
                    throw new IllegalArgumentException("Invalid configuration");
                }

                status.setStatus("DOWNLOADING");
                
                // 创建实际的下载任务
                MapDownloadService.DownloadTask downloadTask = downloadService.createDownloadTask(entity);
                
                // 执行下载
                downloadTask.run();
                
                if (!Thread.currentThread().isInterrupted()) {
                    status.setStatus("COMPLETED");
                    status.setProgress(1.0);
                    status.setMessage("Download completed");
                    logger.info("Task completed: {}", taskId);
                }
                
            } catch (Exception e) {
                status.setStatus("FAILED");
                status.setMessage("Error: " + e.getMessage());
                logger.error("Task failed: {}", taskId, e);
                throw e;
            } finally {
                runningTasks.remove(taskId);
            }
            
            return null;
        }

        private boolean validateConfig(TaskCreateEntity entity) {
            // 检查实体对象是否为空
            if (entity == null) {
                logger.error("TaskCreateEntity is null");
                return false;
            }
            
            // 检查保存路径
            if (entity.getSavePath() == null || entity.getSavePath().trim().isEmpty()) {
                logger.error("Save path is required");
                return false;
            }
            
            // 检查地图类型
            if (entity.getMapType() == null || entity.getMapType().trim().isEmpty()) {
                logger.error("Map type is required");
                return false;
            }
            
            // 检查zoom级别范围
            if (entity.getMinZoom() < 0 || entity.getMaxZoom() > 20) {
                logger.error("Invalid zoom levels: {}-{} (must be 0-20)", 
                           entity.getMinZoom(), entity.getMaxZoom());
                return false;
            }
            
            // 检查zoom级别逻辑关系
            if (entity.getMinZoom() > entity.getMaxZoom()) {
                logger.error("Min zoom {} cannot be greater than max zoom {}", 
                           entity.getMinZoom(), entity.getMaxZoom());
                return false;
            }
            
            // 检查纬度范围
            if (entity.getMinLat() < -90 || entity.getMaxLat() > 90) {
                logger.error("Latitude must be between -90 and 90 degrees. Current values: {} to {}", 
                           entity.getMinLat(), entity.getMaxLat());
                return false;
            }
            
            // 检查经度范围
            if (entity.getMinLng() < -180 || entity.getMaxLng() > 180) {
                logger.error("Longitude must be between -180 and 180 degrees. Current values: {} to {}", 
                           entity.getMinLng(), entity.getMaxLng());
                return false;
            }
            
            // 检查坐标逻辑关系
            if (entity.getMinLat() >= entity.getMaxLat()) {
                logger.error("Min latitude {} must be less than max latitude {}", 
                           entity.getMinLat(), entity.getMaxLat());
                return false;
            }
            
            if (entity.getMinLng() >= entity.getMaxLng()) {
                logger.error("Min longitude {} must be less than max longitude {}", 
                           entity.getMinLng(), entity.getMaxLng());
                return false;
            }
            
            return true;
        }
    }
}