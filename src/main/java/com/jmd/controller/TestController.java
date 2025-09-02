package com.jmd.controller;

import com.jmd.entity.TaskCreateEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/test")
public class TestController {
    
    @PostMapping("/echo")
    public TaskCreateEntity echoTask(@RequestBody TaskCreateEntity entity) {
        System.out.println("Received task entity: " + entity);
        return entity;
    }
}