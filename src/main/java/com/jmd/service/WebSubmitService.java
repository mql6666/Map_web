package com.jmd.service;

import com.jmd.entity.TaskCreateEntity;
import com.jmd.entity.TaskStatus;
import java.util.List;

/**
 * Web提交服务接口
 * 定义地图瓦片下载的核心功能
 */
public interface WebSubmitService {

    /**
     * 区块下载 - 处理多边形区域的地图下载
     * @param entity 下载任务配置实体
     * @return 任务ID
     */
    String blockDownload(TaskCreateEntity entity);

    /**
     * 全球下载 - 处理全球范围的地图下载
     * @param entity 下载任务配置实体
     * @return 任务ID
     */
    String worldDownload(TaskCreateEntity entity);

    /**
     * 获取所有任务状态
     * @return 任务状态列表
     */
    List<TaskStatus> getTaskStatuses();

    /**
     * 取消下载任务
     * @param taskId 任务ID
     */
    void cancelTask(String taskId);

    /**
     * 暂停下载任务
     * @param taskId 任务ID
     */
    void pauseTask(String taskId);

    /**
     * 恢复下载任务
     * @param taskId 任务ID
     */
    void resumeTask(String taskId);
}