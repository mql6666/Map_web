package com.jmd.controller;

import com.jmd.service.TileMergeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.stream.Collectors;

@Controller
@CrossOrigin(origins = "*")
public class PreviewController {
    
    private static final Logger logger = LoggerFactory.getLogger(PreviewController.class);
    
    @Autowired
    private TileMergeService tileMergeService;
    
    // 存储下载文件的根目录，根据实际情况修改
    private static final String DOWNLOAD_ROOT_PATH = "C:/MapDownloads";
    
    /**
     * 设置下载根目录
     * @param path 下载根目录路径
     * @return 操作结果
     */
    @PostMapping("/api/preview/root")
    @ResponseBody
    public ResponseEntity<String> setRootPath(@RequestBody Map<String, String> payload) {
        try {
            String path = payload.get("path");
            if (path == null || path.trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Path is required");
            }
            
            File directory = new File(path);
            if (!directory.exists() || !directory.isDirectory()) {
                return ResponseEntity.badRequest().body("Invalid directory path");
            }
            
            // 更新根目录路径
            System.setProperty("download.root.path", path);
            logger.info("Download root path updated to: {}", path);
            
            return ResponseEntity.ok("Root path updated successfully");
        } catch (Exception e) {
            logger.error("Failed to update root path", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to update root path");
        }
    }
    
    /**
     * 获取当前下载根目录
     * @return 当前下载根目录
     */
    @GetMapping("/api/preview/root")
    @ResponseBody
    public ResponseEntity<String> getRootPath() {
        try {
            String path = System.getProperty("download.root.path", DOWNLOAD_ROOT_PATH);
            return ResponseEntity.ok(path);
        } catch (Exception e) {
            logger.error("Failed to get root path", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to get root path");
        }
    }
    
    /**
     * 获取指定目录下的瓦片文件列表
     * @param path 相对于下载根目录的路径
     * @return 瓦片文件列表
     */
    @GetMapping("/api/preview/files")
    @ResponseBody
    public ResponseEntity<List<String>> listTiles(@RequestParam(defaultValue = "") String path) {
        try {
            // 获取当前根目录
            String rootPath = System.getProperty("download.root.path", DOWNLOAD_ROOT_PATH);
            
            // 构建完整路径
            Path fullPath = Paths.get(rootPath, path).normalize();
            
            // 安全检查：确保路径在下载根目录内
            if (!fullPath.startsWith(rootPath)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
            
            File directory = fullPath.toFile();
            if (!directory.exists() || !directory.isDirectory()) {
                return ResponseEntity.notFound().build();
            }
            
            // 获取目录中的文件和子目录
            File[] files = directory.listFiles();
            if (files == null) {
                return ResponseEntity.ok(Collections.emptyList());
            }
            
            // 过滤出瓦片文件和目录
            List<String> result = Arrays.stream(files)
                .filter(file -> file.isDirectory() || isTileFile(file))
                .map(file -> file.isDirectory() ? file.getName() + "/" : file.getName())
                .sorted()
                .collect(Collectors.toList());
            
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Failed to list tiles", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * 获取瓦片文件内容
     * @param path 相对于下载根目录的文件路径
     * @return 瓦片文件内容
     */
    @GetMapping("/api/preview/tile")
    public ResponseEntity<Resource> getTile(@RequestParam String path) {
        try {
            // 获取当前根目录
            String rootPath = System.getProperty("download.root.path", DOWNLOAD_ROOT_PATH);
            
            // 构建完整路径
            Path fullPath = Paths.get(rootPath, path).normalize();
            
            // 安全检查：确保路径在下载根目录内
            if (!fullPath.startsWith(rootPath)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
            
            File file = fullPath.toFile();
            if (!file.exists() || !file.isFile() || !isTileFile(file)) {
                return ResponseEntity.notFound().build();
            }
            
            FileSystemResource resource = new FileSystemResource(file);
            HttpHeaders headers = new HttpHeaders();
            
            // 设置正确的Content-Type
            String contentType = Files.probeContentType(fullPath);
            if (contentType == null) {
                // 默认为PNG
                contentType = "image/png";
            }
            headers.setContentType(MediaType.parseMediaType(contentType));
            
            return ResponseEntity.ok()
                .headers(headers)
                .body(resource);
        } catch (Exception e) {
            logger.error("Failed to get tile", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * 判断是否为瓦片文件
     * @param file 文件
     * @return 是否为瓦片文件
     */
    private boolean isTileFile(File file) {
        if (file.isDirectory()) {
            return false;
        }
        
        String name = file.getName().toLowerCase();
        return name.endsWith(".png") || name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".webp");
    }
    
    /**
     * 获取指定地图类型和缩放级别的可用瓦片范围
     * @param mapType 地图类型
     * @param zoom 缩放级别
     * @return 瓦片范围信息
     */
    @GetMapping("/api/preview/tile-range")
    @ResponseBody
    public ResponseEntity<TileMergeService.TileRangeInfo> getTileRange(
            @RequestParam String mapType, 
            @RequestParam int zoom) {
        try {
            TileMergeService.TileRangeInfo rangeInfo = tileMergeService.getAvailableTileRange(mapType, zoom);
            return ResponseEntity.ok(rangeInfo);
        } catch (Exception e) {
            logger.error("Failed to get tile range", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new TileMergeService.TileRangeInfo(false, "Error: " + e.getMessage()));
        }
    }
    
    /**
     * 拼接瓦片
     * @param request 拼接请求参数
     * @return 拼接结果
     */
    @PostMapping("/api/preview/merge-tiles")
    @ResponseBody
    public ResponseEntity<TileMergeService.MergeResult> mergeTiles(
            @RequestBody TileMergeService.MergeRequest request) {
        try {
            TileMergeService.MergeResult result = tileMergeService.mergeTiles(request);
            
            if (result.isSuccess()) {
                return ResponseEntity.ok(result);
            } else {
                return ResponseEntity.badRequest().body(result);
            }
        } catch (Exception e) {
            logger.error("Failed to merge tiles", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new TileMergeService.MergeResult(false, "Error: " + e.getMessage()));
        }
    }
    
    /**
     * 获取拼接后的地图图像
     * @param path 相对于下载根目录的文件路径
     * @return 拼接后的地图图像
     */
    @GetMapping("/api/preview/merged-image")
    public ResponseEntity<Resource> getMergedImage(@RequestParam String path) {
        try {
            // 获取当前根目录
            String rootPath = System.getProperty("download.root.path", DOWNLOAD_ROOT_PATH);
            
            // 构建完整路径
            Path fullPath = Paths.get(rootPath, path).normalize();
            
            // 安全检查：确保路径在下载根目录内
            if (!fullPath.startsWith(rootPath)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
            
            File file = fullPath.toFile();
            if (!file.exists() || !file.isFile()) {
                return ResponseEntity.notFound().build();
            }
            
            // 检查是否为图像文件
            String name = file.getName().toLowerCase();
            if (!(name.endsWith(".png") || name.endsWith(".jpg") || 
                  name.endsWith(".jpeg") || name.endsWith(".webp"))) {
                return ResponseEntity.badRequest().build();
            }
            
            FileSystemResource resource = new FileSystemResource(file);
            HttpHeaders headers = new HttpHeaders();
            
            // 设置正确的Content-Type
            String contentType = Files.probeContentType(fullPath);
            if (contentType == null) {
                // 默认为PNG
                contentType = "image/png";
            }
            headers.setContentType(MediaType.parseMediaType(contentType));
            
            return ResponseEntity.ok()
                .headers(headers)
                .body(resource);
        } catch (Exception e) {
            logger.error("Failed to get merged image", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * 获取已拼接的地图列表
     * @return 已拼接的地图列表
     */
    @GetMapping("/api/preview/merged-maps")
    @ResponseBody
    public ResponseEntity<List<String>> getMergedMaps() {
        try {
            // 获取当前根目录
            String rootPath = System.getProperty("download.root.path", DOWNLOAD_ROOT_PATH);
            
            // 构建拼接文件目录路径
            Path mergedPath = Paths.get(rootPath, "merged").normalize();
            
            File mergedDir = mergedPath.toFile();
            if (!mergedDir.exists() || !mergedDir.isDirectory()) {
                return ResponseEntity.ok(Collections.emptyList());
            }
            
            // 获取所有拼接后的图像文件
            File[] files = mergedDir.listFiles((dir, name) -> {
                String lowerName = name.toLowerCase();
                return lowerName.endsWith(".png") || lowerName.endsWith(".jpg") || 
                       lowerName.endsWith(".jpeg") || lowerName.endsWith(".webp");
            });
            
            if (files == null) {
                return ResponseEntity.ok(Collections.emptyList());
            }
            
            // 按修改时间排序（最新的在前）
            List<String> result = Arrays.stream(files)
                .sorted((f1, f2) -> Long.compare(f2.lastModified(), f1.lastModified()))
                .map(file -> "merged/" + file.getName())
                .collect(Collectors.toList());
            
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Failed to get merged maps", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * 获取整个文件夹的瓦片范围信息
     * @param mapType 地图类型
     * @return 整个文件夹的瓦片范围信息
     */
    @GetMapping("/api/preview/full-folder-range")
    @ResponseBody
    public ResponseEntity<Map<Integer, TileMergeService.TileRangeInfo>> getFullFolderRange(
            @RequestParam String mapType) {
        try {
            Map<Integer, TileMergeService.TileRangeInfo> fullRange = tileMergeService.getFullFolderTileRange(mapType);
            return ResponseEntity.ok(fullRange);
        } catch (Exception e) {
            logger.error("Failed to get full folder range", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Collections.emptyMap());
        }
    }
    
    /**
     * 拼接整个文件夹的瓦片
     * @param request 拼接请求参数
     * @return 拼接结果
     */
    @PostMapping("/api/preview/merge-full-folder")
    @ResponseBody
    public ResponseEntity<TileMergeService.MergeResult> mergeFullFolder(
            @RequestBody TileMergeService.MergeRequest request) {
        try {
            // 设置拼接模式为整个文件夹
            request.setMergeMode(TileMergeService.MergeMode.FULL_FOLDER);
            
            TileMergeService.MergeResult result = tileMergeService.mergeTiles(request);
            
            if (result.isSuccess()) {
                return ResponseEntity.ok(result);
            } else {
                return ResponseEntity.badRequest().body(result);
            }
        } catch (Exception e) {
            logger.error("Failed to merge full folder", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new TileMergeService.MergeResult(false, "Error: " + e.getMessage()));
        }
    }
}