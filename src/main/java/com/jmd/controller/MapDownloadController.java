package com.jmd.controller;

import com.jmd.entity.TaskCreateEntity;
import com.jmd.entity.TaskStatus;
import com.jmd.service.WebSubmitService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Controller
@CrossOrigin(origins = "*") // 允许所有域的请求，开发环境使用，生产环境应更严格配置
public class MapDownloadController {
    
    private static final Logger logger = LoggerFactory.getLogger(MapDownloadController.class);

    @Autowired
    private WebSubmitService webSubmitService;

    @GetMapping("/")
    public String index(Model model) {
        // 添加地图类型选项到模型
        model.addAttribute("mapTypes", List.of(
            "google", "satellite", "terrain", "openstreetmap", "bing",
            // 天地图墨卡托投影
            "tianditu_vec", "tianditu_img", "tianditu_ter",
            "tianditu_cva", "tianditu_cia", "tianditu_cta",
            // 天地图经纬度投影
            "tianditu_vec_c", "tianditu_img_c", "tianditu_ter_c",
            "tianditu_cva_c", "tianditu_cia_c", "tianditu_cta_c",
            // 兼容旧版本
            "tianditu", "tianditu_satellite", "tianditu_terrain"
        ));
        return "index";
    }

    @GetMapping("/test")
    public String test() {
        return "test";
    }

    @PostMapping("/api/tasks")
    @ResponseBody
    public ResponseEntity<String> createTask(@RequestBody TaskCreateEntity entity) {
        try {
            logger.info("Received task creation request with entity: {}", entity);
            
            // 验证关键参数
            if (entity == null) {
                logger.error("TaskCreateEntity is null");
                return ResponseEntity.badRequest().body("TaskCreateEntity is null");
            }
            
            if (entity.getSavePath() == null || entity.getSavePath().trim().isEmpty()) {
                logger.error("Save path is required");
                return ResponseEntity.badRequest().body("Save path is required");
            }
            
            if (entity.getMapType() == null || entity.getMapType().trim().isEmpty()) {
                logger.error("Map type is required");
                return ResponseEntity.badRequest().body("Map type is required");
            }
            
            logger.info("Task parameters - MapType: {}, SavePath: {}, MinLat: {}, MaxLat: {}, MinLng: {}, MaxLng: {}, MinZoom: {}, MaxZoom: {}",
                       entity.getMapType(), entity.getSavePath(), entity.getMinLat(), entity.getMaxLat(), 
                       entity.getMinLng(), entity.getMaxLng(), entity.getMinZoom(), entity.getMaxZoom());
            
            String taskId = webSubmitService.blockDownload(entity);
            logger.info("Task created successfully with ID: {}", taskId);
            return ResponseEntity.ok(taskId);
        } catch (Exception e) {
            logger.error("Failed to create task", e);
            return ResponseEntity.badRequest().body("Failed to create task: " + e.getMessage());
        }
    }

    @PostMapping("/api/tasks/{taskId}/start")
    @ResponseBody
    public ResponseEntity<String> startTask(@PathVariable String taskId) {
        try {
            webSubmitService.resumeTask(taskId);
            return ResponseEntity.ok("Task started");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to start task: " + e.getMessage());
        }
    }

    @PostMapping("/api/tasks/{taskId}/pause")
    @ResponseBody
    public ResponseEntity<String> pauseTask(@PathVariable String taskId) {
        try {
            webSubmitService.pauseTask(taskId);
            return ResponseEntity.ok("Task paused");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to pause task: " + e.getMessage());
        }
    }

    @DeleteMapping("/api/tasks/{taskId}")
    @ResponseBody
    public ResponseEntity<String> cancelTask(@PathVariable String taskId) {
        try {
            webSubmitService.cancelTask(taskId);
            return ResponseEntity.ok("Task cancelled");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to cancel task: " + e.getMessage());
        }
    }

    @GetMapping("/api/tasks")
    @ResponseBody
    public ResponseEntity<List<TaskStatus>> getTasks() {
        try {
            List<TaskStatus> tasks = webSubmitService.getTaskStatuses();
            return ResponseEntity.ok(tasks);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }

    @GetMapping("/api/tasks/{taskId}")
    @ResponseBody
    public ResponseEntity<TaskStatus> getTask(@PathVariable String taskId) {
        try {
            List<TaskStatus> tasks = webSubmitService.getTaskStatuses();
            TaskStatus task = tasks.stream()
                    .filter(t -> t.getTaskId().equals(taskId))
                    .findFirst()
                    .orElse(null);
            
            if (task != null) {
                return ResponseEntity.ok(task);
            } else {
                return ResponseEntity.notFound().build();
            }
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
}