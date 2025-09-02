package com.jmd.entity;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * 任务状态实体类
 * 用于跟踪和管理下载任务的实时状态
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TaskStatus {
    private final String taskId;
    private final String taskType;
    private String status;
    private double progress;
    private String message;
    private final TaskCreateEntity entity;

    public TaskStatus(String taskId, String taskType, String status, double progress, TaskCreateEntity entity) {
        this.taskId = taskId;
        this.taskType = taskType;
        this.status = status;
        this.progress = progress;
        this.message = "";
        this.entity = entity;
    }

    // Getters
    @JsonProperty("taskId")
    public String getTaskId() {
        return taskId;
    }

    @JsonProperty("taskType")
    public String getTaskType() {
        return taskType;
    }

    @JsonProperty("status")
    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    @JsonProperty("progress")
    public double getProgress() {
        return progress;
    }

    public void setProgress(double progress) {
        this.progress = progress;
    }

    @JsonProperty("message")
    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    @JsonProperty("entity")
    public TaskCreateEntity getEntity() {
        return entity;
    }

    @Override
    public String toString() {
        return "TaskStatus{" +
                "taskId='" + taskId + '\'' +
                ", taskType='" + taskType + '\'' +
                ", status='" + getStatus() + '\'' +
                ", progress=" + getProgress() +
                ", message='" + getMessage() + '\'' +
                '}';
    }
}