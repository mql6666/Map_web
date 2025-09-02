package com.jmd.service;

import com.jmd.entity.TaskCreateEntity;
import com.jmd.entity.TaskStatus;
import org.apache.http.client.methods.HttpGet;
import org.apache.http.impl.client.CloseableHttpClient;
import org.apache.http.impl.client.HttpClients;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.*;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class MapDownloadService {
    private static final Logger logger = LoggerFactory.getLogger(MapDownloadService.class);
    
    public DownloadTask createDownloadTask(TaskCreateEntity config) {
        return new DownloadTask(config);
    }

    public static class DownloadTask implements Runnable {
        private final TaskCreateEntity config;
        private final AtomicLong downloadedBytes = new AtomicLong(0);
        private final AtomicLong totalBytes = new AtomicLong(0);
        
        // 天地图密钥列表 - 参考TianDiTuDownload.java的实现
        private static final java.util.List<String> TIANDITU_TOKENS = java.util.Arrays.asList(
            "f23264ec7d30cc186eecde88c70d971f",
            "86234145d7b24f2717adbe8fd1fde585",
            "4d0e20bae9d0e7322b2ed1d4e2d12ad9",
            "88ee1e6bc55dfee4b2c8fbc05d6b2efc",
            "07212e227a066a407248ce9795267e5a",
            "6676fae13f0adf3f83262ef10245d96b",
            "e8137df26804a19e80ac6180c74e90fd",
            "ca53ec007af95db8936ac1433b908d59",
            "826b0b15447aefcb5cc2aaf9920a1af0",
            "47124d57eb28ede0ccdc3e4b13f596e5",
            "28a7b42330bc5b5e684612e9ea881004",
            "45b227ca2e5d1d84999d079e703b05ed",
            "3f7dc6ee4f4b5a2963b2935730ea3e26"
        );
        
        private static final java.util.concurrent.atomic.AtomicInteger tokenCounter = new java.util.concurrent.atomic.AtomicInteger(0);
        
        public DownloadTask(TaskCreateEntity config) {
            this.config = config;
        }

        @Override
        public void run() {
            try {
                downloadTiles();
            } catch (Exception e) {
                logger.error("Download task failed", e);
                throw new RuntimeException(e);
            }
        }

        private void downloadTiles() throws Exception {
            String mapType = config.getMapType();
            int minZoom = config.getMinZoom();
            int maxZoom = config.getMaxZoom();
            double minLat = config.getMinLat();
            double maxLat = config.getMaxLat();
            double minLng = config.getMinLng();
            double maxLng = config.getMaxLng();
            
            // 添加日志信息
            logger.info("Download tiles with parameters: mapType={}, minZoom={}, maxZoom={}, minLat={}, maxLat={}, minLng={}, maxLng={}",
                       mapType, minZoom, maxZoom, minLat, maxLat, minLng, maxLng);
            
            // 计算总瓦片数
            long totalTiles = calculateTotalTiles(minZoom, maxZoom, minLat, maxLat, minLng, maxLng);
            totalBytes.set(totalTiles * 1024); // 估算每个瓦片1KB
            
            logger.info("Starting download: {} tiles for map type {}", totalTiles, mapType);
            
            long downloadedCount = 0;
            
            try (CloseableHttpClient httpClient = HttpClients.createDefault()) {
                for (int zoom = minZoom; zoom <= maxZoom; zoom++) {
                    // 添加日志信息
                    logger.info("Processing zoom level: {}", zoom);
                    
                    // 检查zoom级别是否超过OpenStreetMap的最大支持级别
                    if ("openstreetmap".equalsIgnoreCase(mapType) && zoom > 19) {
                        logger.warn("OpenStreetMap only supports zoom levels up to 19, skipping zoom level {}", zoom);
                        continue;
                    }
                    
                    // 检查线程是否被中断
                    if (Thread.currentThread().isInterrupted()) {
                        logger.info("Download cancelled by user");
                        return;
                    }
                    
                    // 计算瓦片坐标范围
                    TileBounds bounds = calculateTileBounds(zoom, minLat, maxLat, minLng, maxLng);
                    logger.info("Tile bounds for zoom {}: minX={}, maxX={}, minY={}, maxY={}", 
                               zoom, bounds.minX, bounds.maxX, bounds.minY, bounds.maxY);
                    
                    for (int x = bounds.minX; x <= bounds.maxX; x++) {
                        for (int y = bounds.minY; y <= bounds.maxY; y++) {
                            // 检查线程是否被中断
                            if (Thread.currentThread().isInterrupted()) {
                                logger.info("Download cancelled by user");
                                return;
                            }
                            
                            String tileUrl = buildTileUrl(mapType, zoom, x, y);
                            // 如果URL为null，说明zoom级别超出服务支持范围，跳过这个瓦片
                            if (tileUrl == null) {
                                continue;
                            }
                            String filePath = buildFilePath(config.getSavePath(), mapType, zoom, x, y);
                            
                            try {
                                downloadTile(httpClient, tileUrl, filePath);
                                downloadedCount++;
                                
                                // 防止过快下载
                                Thread.sleep(100);
                                
                            } catch (IOException e) {
                                logger.warn("Failed to download tile: {} - {}", tileUrl, e.getMessage());
                            }
                        }
                    }
                }
            }
            
            logger.info("Download completed: {} tiles downloaded", downloadedCount);
        }

        private long calculateTotalTiles(int minZoom, int maxZoom, double minLat, double maxLat, 
                                       double minLng, double maxLng) {
            long total = 0;
            for (int zoom = minZoom; zoom <= maxZoom; zoom++) {
                TileBounds bounds = calculateTileBounds(zoom, minLat, maxLat, minLng, maxLng);
                total += (bounds.maxX - bounds.minX + 1L) * (bounds.maxY - bounds.minY + 1L);
            }
            return total;
        }

        private TileBounds calculateTileBounds(int zoom, double minLat, double maxLat, 
                                             double minLng, double maxLng) {
            int tilesPerSide = (int) Math.pow(2, zoom);
            
            // 添加日志信息
            logger.info("Calculating tile bounds for zoom {}: tilesPerSide={}", zoom, tilesPerSide);
            
            int minX = (int) Math.floor((minLng + 180.0) / 360.0 * tilesPerSide);
            int maxX = (int) Math.floor((maxLng + 180.0) / 360.0 * tilesPerSide);
            
            double latRad1 = Math.toRadians(minLat);
            double latRad2 = Math.toRadians(maxLat);
            int minY = (int) Math.floor((1 - Math.log(Math.tan(latRad1) + 1 / Math.cos(latRad1)) / Math.PI) / 2 * tilesPerSide);
            int maxY = (int) Math.floor((1 - Math.log(Math.tan(latRad2) + 1 / Math.cos(latRad2)) / Math.PI) / 2 * tilesPerSide);
            
            // 添加更多日志信息
            logger.info("Bounds calculated: minX={}, maxX={}, minY={}, maxY={}", minX, maxX, minY, maxY);
            
            // 修复 minY > maxY 的情况
            if (minY > maxY) {
                int temp = minY;
                minY = maxY;
                maxY = temp;
            }
            
            TileBounds bounds = new TileBounds(Math.max(0, minX), Math.min(tilesPerSide - 1, maxX), 
                                Math.max(0, minY), Math.min(tilesPerSide - 1, maxY));
            
            logger.info("Final bounds: minX={}, maxX={}, minY={}, maxY={}", bounds.minX, bounds.maxX, bounds.minY, bounds.maxY);
            
            return bounds;
        }

        private String buildTileUrl(String mapType, int zoom, int x, int y) {
            // 天地图服务器列表
            String[] servers = {"t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7"};
            String server = servers[(int) (Math.random() * servers.length)];
            
            // 检查zoom级别是否超过服务的最大支持级别
            switch (mapType.toLowerCase()) {
                case "google":
                case "satellite":
                case "terrain":
                    if (zoom > 20) {
                        logger.warn("Google Maps only supports zoom levels up to 20, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("https://mt1.google.com/vt/lyrs=m&x=%d&y=%d&z=%d", x, y, zoom);
                case "openstreetmap":
                    if (zoom > 19) {
                        logger.warn("OpenStreetMap only supports zoom levels up to 19, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("https://tile.openstreetmap.org/%d/%d/%d.png", zoom, x, y);
                case "bing":
                    if (zoom > 20) {
                        logger.warn("Bing Maps only supports zoom levels up to 20, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("https://ecn.t3.tiles.virtualearth.net/tiles/r%s.png?g=1", 
                                       quadKey(zoom, x, y));
                case "tianditu_vec":
                case "tianditu_cva":
                case "tianditu_cia":
                case "tianditu_cta":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_img":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_ter":
                    if (zoom > 14) {
                        logger.warn("Tianditu terrain maps only support zoom levels up to 14, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/ter_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ter&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_vec_c":
                case "tianditu_cva_c":
                case "tianditu_cia_c":
                case "tianditu_cta_c":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/vec_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_img_c":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/img_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_ter_c":
                    if (zoom > 14) {
                        logger.warn("Tianditu terrain maps only support zoom levels up to 14, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/ter_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ter&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                // 兼容旧版本
                case "tianditu":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_satellite":
                    if (zoom > 18) {
                        logger.warn("Tianditu maps only support zoom levels up to 18, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                case "tianditu_terrain":
                    if (zoom > 14) {
                        logger.warn("Tianditu terrain maps only support zoom levels up to 14, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("http://%s.tianditu.gov.cn/ter_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ter&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d&tk=%s", 
                                       server, zoom, y, x, getTiandituToken());
                default:
                    // 默认使用OpenStreetMap
                    if (zoom > 19) {
                        logger.warn("OpenStreetMap only supports zoom levels up to 19, requested zoom: {}", zoom);
                        return null;
                    }
                    return String.format("https://tile.openstreetmap.org/%d/%d/%d.png", zoom, x, y);
            }
        }

        private String buildFilePath(String basePath, String mapType, int zoom, int x, int y) {
            return String.format("%s%s%s%s%d%s%d%s%d.%s", 
                               basePath, 
                               File.separator, mapType, 
                               File.separator, zoom, 
                               File.separator, x, 
                               File.separator, y, 
                               getFileExtension(mapType));
        }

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
        
        private String getTiandituToken() {
            // 使用轮换方式获取密钥，参考TianDiTuDownload.java的实现
            int index = tokenCounter.getAndIncrement() % TIANDITU_TOKENS.size();
            return TIANDITU_TOKENS.get(index);
        }

        private String quadKey(int zoom, int x, int y) {
            StringBuilder quadKey = new StringBuilder();
            for (int i = zoom; i > 0; i--) {
                char digit = '0';
                int mask = 1 << (i - 1);
                if ((x & mask) != 0) {
                    digit++;
                }
                if ((y & mask) != 0) {
                    digit += 2;
                }
                quadKey.append(digit);
            }
            return quadKey.toString();
        }

        private void downloadTile(CloseableHttpClient httpClient, String url, String filePath) throws IOException {
            File file = new File(filePath);
            if (file.exists()) {
                downloadedBytes.addAndGet(file.length());
                return; // 已存在，跳过
            }

            // 确保目录存在
            file.getParentFile().mkdirs();

            HttpGet request = new HttpGet(url);
            request.setHeader("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");

            try (var response = httpClient.execute(request)) {
                if (response.getStatusLine().getStatusCode() == 200) {
                    try (InputStream inputStream = response.getEntity().getContent();
                         FileOutputStream outputStream = new FileOutputStream(file)) {
                        
                        byte[] buffer = new byte[8192];
                        int bytesRead;
                        while ((bytesRead = inputStream.read(buffer)) != -1) {
                            outputStream.write(buffer, 0, bytesRead);
                            downloadedBytes.addAndGet(bytesRead);
                        }
                    }
                } else {
                    throw new IOException("HTTP " + response.getStatusLine().getStatusCode());
                }
            }
        }

        public long getDownloadedBytes() {
            return downloadedBytes.get();
        }

        public long getTotalBytes() {
            return totalBytes.get();
        }

        private static class TileBounds {
            final int minX, maxX, minY, maxY;
            
            TileBounds(int minX, int maxX, int minY, int maxY) {
                this.minX = minX;
                this.maxX = maxX;
                this.minY = minY;
                this.maxY = maxY;
            }
        }
    }
}