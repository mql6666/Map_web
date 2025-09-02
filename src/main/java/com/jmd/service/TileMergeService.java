package com.jmd.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 瓦片拼接服务
 * 将多个瓦片图像合并成一个完整的地图图像
 */
@Service
public class TileMergeService {
    
    private static final Logger logger = LoggerFactory.getLogger(TileMergeService.class);
    
    /**
     * 瓦片拼接请求参数
     */
    public static class MergeRequest {
        private String mapType;
        private int zoom; // 单级拼接时使用
        private int minZoom; // 多级拼接时的最小缩放级别
        private int maxZoom; // 多级拼接时的最大缩放级别
        private int minX;
        private int maxX;
        private int minY;
        private int maxY;
        private String outputFormat = "png"; // 输出格式：png, jpg
        private int tileSize = 256; // 瓦片大小，默认256x256
        private MergeMode mergeMode = MergeMode.SINGLE_ZOOM; // 拼接模式
        private boolean autoDetectRange = false; // 是否自动检测范围
        
        // getters and setters
        public String getMapType() { return mapType; }
        public void setMapType(String mapType) { this.mapType = mapType; }
        
        public int getZoom() { return zoom; }
        public void setZoom(int zoom) { this.zoom = zoom; }
        
        public int getMinZoom() { return minZoom; }
        public void setMinZoom(int minZoom) { this.minZoom = minZoom; }
        
        public int getMaxZoom() { return maxZoom; }
        public void setMaxZoom(int maxZoom) { this.maxZoom = maxZoom; }
        
        public int getMinX() { return minX; }
        public void setMinX(int minX) { this.minX = minX; }
        
        public int getMaxX() { return maxX; }
        public void setMaxX(int maxX) { this.maxX = maxX; }
        
        public int getMinY() { return minY; }
        public void setMinY(int minY) { this.minY = minY; }
        
        public int getMaxY() { return maxY; }
        public void setMaxY(int maxY) { this.maxY = maxY; }
        
        public String getOutputFormat() { return outputFormat; }
        public void setOutputFormat(String outputFormat) { this.outputFormat = outputFormat; }
        
        public int getTileSize() { return tileSize; }
        public void setTileSize(int tileSize) { this.tileSize = tileSize; }
        
        public MergeMode getMergeMode() { return mergeMode; }
        public void setMergeMode(MergeMode mergeMode) { this.mergeMode = mergeMode; }
        
        public boolean isAutoDetectRange() { return autoDetectRange; }
        public void setAutoDetectRange(boolean autoDetectRange) { this.autoDetectRange = autoDetectRange; }
    }
    
    /**
     * 拼接模式枚举
     */
    public enum MergeMode {
        SINGLE_ZOOM,    // 单缩放级别拼接
        MULTI_ZOOM,     // 多缩放级别拼接（金字塔式）
        FULL_FOLDER     // 整个文件夹拼接
    }
    
    /**
     * 瓦片拼接结果
     */
    public static class MergeResult {
        private boolean success;
        private String message;
        private String outputPath;
        private int imageWidth;
        private int imageHeight;
        private int tileCount;
        private MergeMode mergeMode;
        private List<String> outputPaths = new ArrayList<>(); // 多级拼接时的多个输出文件
        private Map<Integer, TileRangeInfo> zoomLevelStats = new HashMap<>(); // 各缩放级别的统计信息
        
        public MergeResult(boolean success, String message) {
            this.success = success;
            this.message = message;
        }
        
        // getters and setters
        public boolean isSuccess() { return success; }
        public void setSuccess(boolean success) { this.success = success; }
        
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        
        public String getOutputPath() { return outputPath; }
        public void setOutputPath(String outputPath) { this.outputPath = outputPath; }
        
        public int getImageWidth() { return imageWidth; }
        public void setImageWidth(int imageWidth) { this.imageWidth = imageWidth; }
        
        public int getImageHeight() { return imageHeight; }
        public void setImageHeight(int imageHeight) { this.imageHeight = imageHeight; }
        
        public int getTileCount() { return tileCount; }
        public void setTileCount(int tileCount) { this.tileCount = tileCount; }
        
        public MergeMode getMergeMode() { return mergeMode; }
        public void setMergeMode(MergeMode mergeMode) { this.mergeMode = mergeMode; }
        
        public List<String> getOutputPaths() { return outputPaths; }
        public void setOutputPaths(List<String> outputPaths) { this.outputPaths = outputPaths; }
        
        public Map<Integer, TileRangeInfo> getZoomLevelStats() { return zoomLevelStats; }
        public void setZoomLevelStats(Map<Integer, TileRangeInfo> zoomLevelStats) { this.zoomLevelStats = zoomLevelStats; }
    }
    
    /**
     * 合并瓦片
     * @param request 拼接请求参数
     * @return 拼接结果
     */
    public MergeResult mergeTiles(MergeRequest request) {
        try {
            logger.info("Starting tile merge: mapType={}, mergeMode={}", 
                       request.getMapType(), request.getMergeMode());
            
            // 验证参数
            if (!validateRequest(request)) {
                return new MergeResult(false, "Invalid request parameters");
            }
            
            // 根据拼接模式选择不同的处理方法
            switch (request.getMergeMode()) {
                case SINGLE_ZOOM:
                    return mergeSingleZoomTiles(request);
                case MULTI_ZOOM:
                    return mergeMultiZoomTiles(request);
                case FULL_FOLDER:
                    return mergeFullFolderTiles(request);
                default:
                    return new MergeResult(false, "Unsupported merge mode: " + request.getMergeMode());
            }
            
        } catch (Exception e) {
            logger.error("Failed to merge tiles", e);
            return new MergeResult(false, "Error: " + e.getMessage());
        }
    }
    
    /**
     * 验证拼接请求参数
     */
    private boolean validateRequest(MergeRequest request) {
        if (request.getMapType() == null || request.getMapType().trim().isEmpty()) {
            logger.warn("Map type is null or empty");
            return false;
        }
        
        // 根据拼接模式选择不同的验证逻辑
        switch (request.getMergeMode()) {
            case SINGLE_ZOOM:
                return validateSingleZoomRequest(request);
            case MULTI_ZOOM:
                return validateMultiZoomRequest(request);
            case FULL_FOLDER:
                return validateFullFolderRequest(request);
            default:
                logger.warn("Unknown merge mode: {}", request.getMergeMode());
                return false;
        }
    }
    
    /**
     * 验证单缩放级别拼接参数
     */
    private boolean validateSingleZoomRequest(MergeRequest request) {
        if (request.getZoom() < 0 || request.getZoom() > 20) {
            logger.warn("Invalid zoom level: {}", request.getZoom());
            return false;
        }
        
        if (request.getMinX() > request.getMaxX() || request.getMinY() > request.getMaxY()) {
            logger.warn("Invalid tile range: minX={}, maxX={}, minY={}, maxY={}", 
                       request.getMinX(), request.getMaxX(), request.getMinY(), request.getMaxY());
            return false;
        }
        
        // 限制最大瓦片数量（防止内存溢出）
        int tilesX = request.getMaxX() - request.getMinX() + 1;
        int tilesY = request.getMaxY() - request.getMinY() + 1;
        int totalTiles = tilesX * tilesY;
        
        if (totalTiles > 10000) {
            logger.warn("Too many tiles requested: {}", totalTiles);
            return false;
        }
        
        // 限制输出图像大小（防止内存溢出）
        long imageSize = (long) tilesX * tilesY * request.getTileSize() * request.getTileSize();
        if (imageSize > 100_000_000L) {
            logger.warn("Output image too large: {} pixels", imageSize);
            return false;
        }
        
        return true;
    }
    
    /**
     * 验证多缩放级别拼接参数
     */
    private boolean validateMultiZoomRequest(MergeRequest request) {
        if (request.getMinZoom() < 0 || request.getMinZoom() > 20) {
            logger.warn("Invalid min zoom level: {}", request.getMinZoom());
            return false;
        }
        
        if (request.getMaxZoom() < 0 || request.getMaxZoom() > 20) {
            logger.warn("Invalid max zoom level: {}", request.getMaxZoom());
            return false;
        }
        
        if (request.getMinZoom() > request.getMaxZoom()) {
            logger.warn("Min zoom ({}) cannot be greater than max zoom ({})", 
                       request.getMinZoom(), request.getMaxZoom());
            return false;
        }
        
        // 限制缩放级别范围，防止生成过多文件
        int zoomRange = request.getMaxZoom() - request.getMinZoom() + 1;
        if (zoomRange > 10) {
            logger.warn("Too many zoom levels requested: {}", zoomRange);
            return false;
        }
        
        return true;
    }
    
    /**
     * 验证整个文件夹拼接参数
     */
    private boolean validateFullFolderRequest(MergeRequest request) {
        // 整个文件夹拼接只需要验证地图类型和输出参数
        if (request.getOutputFormat() == null || request.getOutputFormat().trim().isEmpty()) {
            logger.warn("Output format is null or empty");
            return false;
        }
        
        if (request.getTileSize() <= 0 || request.getTileSize() > 1024) {
            logger.warn("Invalid tile size: {}", request.getTileSize());
            return false;
        }
        
        return true;
    }
    
    /**
     * 标准化地图类型名称，确保与实际存储目录一致
     */
    private String normalizeMapType(String mapType) {
        if (mapType == null) {
            return mapType;
        }
        
        switch (mapType.toLowerCase()) {
            case "tianditu":
                return "tianditu_vec"; // 天地图矢量默认使用tianditu_vec目录
            default:
                return mapType;
        }
    }
    
    /**
     * 构建瓦片文件路径
     */
    private String buildTilePath(String rootPath, String mapType, int zoom, int x, int y) {
        String normalizedMapType = normalizeMapType(mapType);
        String extension = getFileExtension(normalizedMapType);
        String path = String.format("%s%s%s%s%d%s%d%s%d.%s", 
                           rootPath, File.separator, normalizedMapType, 
                           File.separator, zoom, 
                           File.separator, x, 
                           File.separator, y, extension);
        
        logger.debug("Building tile path: mapType={} -> normalizedMapType={}, path={}", 
                    mapType, normalizedMapType, path);
        
        return path;
    }
    
    /**
     * 根据地图类型获取文件扩展名
     */
    private String getFileExtension(String mapType) {
        switch (mapType.toLowerCase()) {
            case "openstreetmap":
            case "bing":
            case "tianditu":
            case "tianditu_satellite":
            case "tianditu_terrain":
            case "tianditu_vec":
            case "tianditu_vec_c":
            case "tianditu_img":
            case "tianditu_img_c":
            case "tianditu_ter":
            case "tianditu_ter_c":
            case "tianditu_cva":
            case "tianditu_cva_c":
            case "tianditu_cia":
            case "tianditu_cia_c":
            case "tianditu_cta":
            case "tianditu_cta_c":
                return "png";
            default:
                return "jpg";
        }
    }
    
    /**
     * 生成输出文件路径
     */
    private String generateOutputPath(String rootPath, MergeRequest request) {
        String timestamp = String.valueOf(System.currentTimeMillis());
        String filename;
        
        switch (request.getMergeMode()) {
            case SINGLE_ZOOM:
                filename = String.format("merged_%s_z%d_x%d-%d_y%d-%d_%s.%s",
                                       request.getMapType(),
                                       request.getZoom(),
                                       request.getMinX(), request.getMaxX(),
                                       request.getMinY(), request.getMaxY(),
                                       timestamp,
                                       request.getOutputFormat());
                break;
            case MULTI_ZOOM:
                filename = String.format("merged_%s_z%d-%d_%s.%s",
                                       request.getMapType(),
                                       request.getMinZoom(), request.getMaxZoom(),
                                       timestamp,
                                       request.getOutputFormat());
                break;
            case FULL_FOLDER:
                filename = String.format("merged_%s_full_%s.%s",
                                       request.getMapType(),
                                       timestamp,
                                       request.getOutputFormat());
                break;
            default:
                filename = String.format("merged_%s_%s.%s",
                                       request.getMapType(),
                                       timestamp,
                                       request.getOutputFormat());
        }
        
        return Paths.get(rootPath, "merged", filename).toString();
    }
    
    /**
     * 获取可用的瓦片范围信息
     * @param mapType 地图类型
     * @param zoom 缩放级别
     * @return 可用的瓦片范围
     */
    public TileRangeInfo getAvailableTileRange(String mapType, int zoom) {
        String rootPath = System.getProperty("download.root.path", "C:/MapDownloads");
        String normalizedMapType = normalizeMapType(mapType);
        String zoomDir = Paths.get(rootPath, normalizedMapType, String.valueOf(zoom)).toString();
        
        logger.info("Scanning tile range: mapType={} -> normalizedMapType={}, zoomDir={}", 
                   mapType, normalizedMapType, zoomDir);
        
        File zoomDirFile = new File(zoomDir);
        if (!zoomDirFile.exists() || !zoomDirFile.isDirectory()) {
            logger.warn("Zoom directory does not exist: {}", zoomDir);
            return new TileRangeInfo(false, "No tiles found for zoom level " + zoom + " (Directory: " + zoomDir + ")");
        }
        
        int minX = Integer.MAX_VALUE;
        int maxX = Integer.MIN_VALUE;
        int minY = Integer.MAX_VALUE;
        int maxY = Integer.MIN_VALUE;
        int tileCount = 0;
        
        // 扫描X目录
        File[] xDirs = zoomDirFile.listFiles(File::isDirectory);
        if (xDirs != null) {
            for (File xDir : xDirs) {
                try {
                    int x = Integer.parseInt(xDir.getName());
                    
                    // 扫描Y文件
                    File[] yFiles = xDir.listFiles((dir, name) -> {
                        String ext = getFileExtension(normalizedMapType);
                        boolean matches = name.endsWith("." + ext);
                        if (logger.isDebugEnabled()) {
                            logger.debug("Checking file: {} with extension: {}, matches: {}", name, ext, matches);
                        }
                        return matches;
                    });
                    
                    if (yFiles != null && yFiles.length > 0) {
                        minX = Math.min(minX, x);
                        maxX = Math.max(maxX, x);
                        
                        for (File yFile : yFiles) {
                            String yStr = yFile.getName().substring(0, yFile.getName().lastIndexOf('.'));
                            try {
                                int y = Integer.parseInt(yStr);
                                minY = Math.min(minY, y);
                                maxY = Math.max(maxY, y);
                                tileCount++;
                            } catch (NumberFormatException e) {
                                // 忽略无效的文件名
                            }
                        }
                    }
                } catch (NumberFormatException e) {
                    // 忽略无效的目录名
                }
            }
        }
        
        if (tileCount == 0) {
            logger.warn("No valid tiles found in directory: {} for mapType: {} (normalized: {})", 
                       zoomDir, mapType, normalizedMapType);
            return new TileRangeInfo(false, "No valid tiles found");
        }
        
        logger.info("Tile range scan completed: mapType={} (normalized={}), tileCount={}, X=[{}-{}], Y=[{}-{}]", 
                   mapType, normalizedMapType, tileCount, minX, maxX, minY, maxY);
        
        TileRangeInfo rangeInfo = new TileRangeInfo(true, "Found " + tileCount + " tiles");
        rangeInfo.setMinX(minX);
        rangeInfo.setMaxX(maxX);
        rangeInfo.setMinY(minY);
        rangeInfo.setMaxY(maxY);
        rangeInfo.setTileCount(tileCount);
        
        return rangeInfo;
    }
    
    /**
     * 获取整个地图类型文件夹的瓦片范围信息
     * @param mapType 地图类型
     * @return 全部可用的瓦片范围信息
     */
    public Map<Integer, TileRangeInfo> getFullFolderTileRange(String mapType) {
        String rootPath = System.getProperty("download.root.path", "C:/MapDownloads");
        String normalizedMapType = normalizeMapType(mapType);
        String mapDir = Paths.get(rootPath, normalizedMapType).toString();
        
        logger.info("Scanning full folder tile range: mapType={} -> normalizedMapType={}, mapDir={}", 
                   mapType, normalizedMapType, mapDir);
        
        Map<Integer, TileRangeInfo> allRanges = new HashMap<>();
        
        File mapDirFile = new File(mapDir);
        if (!mapDirFile.exists() || !mapDirFile.isDirectory()) {
            logger.warn("Map directory does not exist: {}", mapDir);
            return allRanges;
        }
        
        // 扫描所有缩放级别目录
        File[] zoomDirs = mapDirFile.listFiles(File::isDirectory);
        if (zoomDirs != null) {
            for (File zoomDir : zoomDirs) {
                try {
                    int zoom = Integer.parseInt(zoomDir.getName());
                    TileRangeInfo rangeInfo = getAvailableTileRange(mapType, zoom);
                    if (rangeInfo.isAvailable()) {
                        allRanges.put(zoom, rangeInfo);
                        logger.debug("Found tiles at zoom level {}: {} tiles", zoom, rangeInfo.getTileCount());
                    }
                } catch (NumberFormatException e) {
                    logger.debug("Skipping non-numeric directory: {}", zoomDir.getName());
                }
            }
        }
        
        logger.info("Full folder scan completed: mapType={} (normalized={}), zoom levels found: {}", 
                   mapType, normalizedMapType, allRanges.keySet());
        
        return allRanges;
    }
    
    /**
     * 单缩放级别瓦片拼接
     */
    private MergeResult mergeSingleZoomTiles(MergeRequest request) {
        logger.info("Single zoom merge: mapType={}, zoom={}, x=[{}-{}], y=[{}-{}]", 
                   request.getMapType(), request.getZoom(), 
                   request.getMinX(), request.getMaxX(), 
                   request.getMinY(), request.getMaxY());
        
        String rootPath = System.getProperty("download.root.path", "C:/MapDownloads");
        
        // 计算输出图像尺寸
        int tilesX = request.getMaxX() - request.getMinX() + 1;
        int tilesY = request.getMaxY() - request.getMinY() + 1;
        int imageWidth = tilesX * request.getTileSize();
        int imageHeight = tilesY * request.getTileSize();
        
        logger.info("Output image size: {}x{} pixels, tiles: {}x{}", 
                   imageWidth, imageHeight, tilesX, tilesY);
        
        // 创建输出图像
        BufferedImage mergedImage = new BufferedImage(imageWidth, imageHeight, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2d = mergedImage.createGraphics();
        
        // 设置背景色（白色）
        g2d.setColor(Color.WHITE);
        g2d.fillRect(0, 0, imageWidth, imageHeight);
        
        // 启用抗锯齿
        g2d.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g2d.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        
        int processedTiles = 0;
        List<String> missingTiles = new ArrayList<>();
        
        // 遍历所有瓦片
        for (int x = request.getMinX(); x <= request.getMaxX(); x++) {
            for (int y = request.getMinY(); y <= request.getMaxY(); y++) {
                String tilePath = buildTilePath(rootPath, request.getMapType(), 
                                              request.getZoom(), x, y);
                File tileFile = new File(tilePath);
                
                if (tileFile.exists() && tileFile.isFile()) {
                    try {
                        BufferedImage tileImage = ImageIO.read(tileFile);
                        if (tileImage != null) {
                            // 计算瓦片在合并图像中的位置
                            int destX = (x - request.getMinX()) * request.getTileSize();
                            int destY = (y - request.getMinY()) * request.getTileSize();
                            
                            // 绘制瓦片
                            g2d.drawImage(tileImage, destX, destY, 
                                        request.getTileSize(), request.getTileSize(), null);
                            processedTiles++;
                        }
                    } catch (IOException e) {
                        logger.warn("Failed to read tile: {} - {}", tilePath, e.getMessage());
                        missingTiles.add(String.format("%d/%d/%d", request.getZoom(), x, y));
                    }
                } else {
                    missingTiles.add(String.format("%d/%d/%d", request.getZoom(), x, y));
                }
            }
        }
        
        g2d.dispose();
        
        // 生成输出文件路径
        String outputPath = generateOutputPath(rootPath, request);
        
        try {
            // 保存合并后的图像
            File outputFile = new File(outputPath);
            outputFile.getParentFile().mkdirs();
            
            boolean saved = ImageIO.write(mergedImage, request.getOutputFormat(), outputFile);
            
            if (!saved) {
                return new MergeResult(false, "Failed to save merged image");
            }
            
            // 构建结果
            MergeResult result = new MergeResult(true, "Tiles merged successfully");
            result.setMergeMode(MergeMode.SINGLE_ZOOM);
            result.setOutputPath(outputPath);
            result.setImageWidth(imageWidth);
            result.setImageHeight(imageHeight);
            result.setTileCount(processedTiles);
            
            logger.info("Single zoom merge completed: {} tiles processed, {} missing, output: {}", 
                       processedTiles, missingTiles.size(), outputPath);
            
            if (!missingTiles.isEmpty()) {
                result.setMessage(String.format("Merged %d tiles (%d missing: %s)", 
                                 processedTiles, missingTiles.size(), 
                                 missingTiles.size() > 5 ? 
                                 missingTiles.subList(0, 5) + "..." : missingTiles));
            }
            
            return result;
            
        } catch (IOException e) {
            logger.error("Failed to save merged image", e);
            return new MergeResult(false, "Failed to save merged image: " + e.getMessage());
        }
    }
    
    /**
     * 多缩放级别瓦片拼接（金字塔式）
     */
    private MergeResult mergeMultiZoomTiles(MergeRequest request) {
        logger.info("Multi zoom merge: mapType={}, zoom=[{}-{}]", 
                   request.getMapType(), request.getMinZoom(), request.getMaxZoom());
        
        List<String> outputPaths = new ArrayList<>();
        Map<Integer, TileRangeInfo> zoomStats = new HashMap<>();
        int totalTileCount = 0;
        
        for (int zoom = request.getMinZoom(); zoom <= request.getMaxZoom(); zoom++) {
            // 为每个缩放级别创建单独的请求
            MergeRequest singleRequest = new MergeRequest();
            singleRequest.setMapType(request.getMapType());
            singleRequest.setZoom(zoom);
            singleRequest.setMergeMode(MergeMode.SINGLE_ZOOM);
            singleRequest.setOutputFormat(request.getOutputFormat());
            singleRequest.setTileSize(request.getTileSize());
            
            // 获取该缩放级别的瓦片范围
            TileRangeInfo rangeInfo = getAvailableTileRange(request.getMapType(), zoom);
            if (!rangeInfo.isAvailable()) {
                logger.warn("No tiles available for zoom level {}", zoom);
                continue;
            }
            
            logger.info("Processing zoom level {}: X=[{}-{}], Y=[{}-{}], {} tiles", 
                       zoom, rangeInfo.getMinX(), rangeInfo.getMaxX(), 
                       rangeInfo.getMinY(), rangeInfo.getMaxY(), rangeInfo.getTileCount());
            
            singleRequest.setMinX(rangeInfo.getMinX());
            singleRequest.setMaxX(rangeInfo.getMaxX());
            singleRequest.setMinY(rangeInfo.getMinY());
            singleRequest.setMaxY(rangeInfo.getMaxY());
            
            // 执行单级拼接
            MergeResult singleResult = mergeSingleZoomTiles(singleRequest);
            if (singleResult.isSuccess()) {
                outputPaths.add(singleResult.getOutputPath());
                zoomStats.put(zoom, rangeInfo);
                totalTileCount += singleResult.getTileCount();
                logger.info("Zoom level {} merge completed: {} tiles, output: {}", 
                           zoom, singleResult.getTileCount(), singleResult.getOutputPath());
            } else {
                logger.warn("Failed to merge zoom level {}: {}", zoom, singleResult.getMessage());
            }
        }
        
        if (outputPaths.isEmpty()) {
            return new MergeResult(false, "No tiles were successfully merged for any zoom level");
        }
        
        MergeResult result = new MergeResult(true, 
            String.format("Multi-zoom merge completed: %d zoom levels (%d-%d), %d total tiles", 
                         outputPaths.size(), request.getMinZoom(), request.getMaxZoom(), totalTileCount));
        result.setMergeMode(MergeMode.MULTI_ZOOM);
        result.setOutputPaths(outputPaths);
        result.setZoomLevelStats(zoomStats);
        result.setTileCount(totalTileCount);
        
        // 设置主输出文件为最后一个（最高缩放级别）
        if (!outputPaths.isEmpty()) {
            result.setOutputPath(outputPaths.get(outputPaths.size() - 1));
        }
        
        logger.info("Multi-zoom merge summary: {} files generated, total {} tiles processed", 
                   outputPaths.size(), totalTileCount);
        
        return result;
    }
    
    /**
     * 整个文件夹瓦片拼接
     */
    private MergeResult mergeFullFolderTiles(MergeRequest request) {
        logger.info("Full folder merge started: mapType={}", request.getMapType());
        
        // 获取整个文件夹的瓦片范围
        Map<Integer, TileRangeInfo> allRanges = getFullFolderTileRange(request.getMapType());
        
        if (allRanges.isEmpty()) {
            String errorMsg = "No tiles found in folder for map type: " + request.getMapType();
            logger.error(errorMsg);
            return new MergeResult(false, errorMsg);
        }
        
        // 设置缩放级别范围
        int minZoom = allRanges.keySet().stream().min(Integer::compareTo).orElse(0);
        int maxZoom = allRanges.keySet().stream().max(Integer::compareTo).orElse(0);
        
        logger.info("Full folder contains {} zoom levels: {}-{}", allRanges.size(), minZoom, maxZoom);
        
        // 显示每个缩放级别的统计信息
        for (Map.Entry<Integer, TileRangeInfo> entry : allRanges.entrySet()) {
            TileRangeInfo info = entry.getValue();
            logger.info("Zoom level {}: {} tiles, X=[{}-{}], Y=[{}-{}]", 
                       entry.getKey(), info.getTileCount(), 
                       info.getMinX(), info.getMaxX(), info.getMinY(), info.getMaxY());
        }
        
        // 创建多级拼接请求
        MergeRequest multiZoomRequest = new MergeRequest();
        multiZoomRequest.setMapType(request.getMapType());
        multiZoomRequest.setMinZoom(minZoom);
        multiZoomRequest.setMaxZoom(maxZoom);
        multiZoomRequest.setOutputFormat(request.getOutputFormat());
        multiZoomRequest.setTileSize(request.getTileSize());
        multiZoomRequest.setMergeMode(MergeMode.MULTI_ZOOM);
        
        // 执行多缩放级别拼接
        MergeResult result = mergeMultiZoomTiles(multiZoomRequest);
        if (result.isSuccess()) {
            result.setMergeMode(MergeMode.FULL_FOLDER);
            result.setMessage(String.format("Full folder merge completed: %d zoom levels (%d-%d), %d total tiles, %d files generated", 
                             result.getOutputPaths().size(), minZoom, maxZoom, result.getTileCount(), result.getOutputPaths().size()));
            
            logger.info("Full folder merge completed successfully: {} files generated", result.getOutputPaths().size());
        } else {
            logger.error("Full folder merge failed: {}", result.getMessage());
        }
        
        return result;
    }
    
    /**
     * 瓦片范围信息
     */
    public static class TileRangeInfo {
        private boolean available;
        private String message;
        private int minX;
        private int maxX;
        private int minY;
        private int maxY;
        private int tileCount;
        
        public TileRangeInfo(boolean available, String message) {
            this.available = available;
            this.message = message;
        }
        
        // getters and setters
        public boolean isAvailable() { return available; }
        public void setAvailable(boolean available) { this.available = available; }
        
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        
        public int getMinX() { return minX; }
        public void setMinX(int minX) { this.minX = minX; }
        
        public int getMaxX() { return maxX; }
        public void setMaxX(int maxX) { this.maxX = maxX; }
        
        public int getMinY() { return minY; }
        public void setMinY(int minY) { this.minY = minY; }
        
        public int getMaxY() { return maxY; }
        public void setMaxY(int maxY) { this.maxY = maxY; }
        
        public int getTileCount() { return tileCount; }
        public void setTileCount(int tileCount) { this.tileCount = tileCount; }
    }
}