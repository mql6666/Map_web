package com.jmd.entity;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.io.Serializable;
import java.util.List;
import java.util.ArrayList;

/**
 * 下载任务创建实体
 * 封装地图下载的所有配置参数
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TaskCreateEntity implements Serializable {

    private static final long serialVersionUID = 1L;

    // 基础配置
    private String url;
    private String savePath;
    private List<Integer> zoomList;
    private String polygon;
    private String mapType;
    private String imgType;
    private String tileName;
    private boolean isMerge;
    private boolean isCover;
    
    // 坐标范围配置（与前端保持一致）
    private double minLat;
    private double maxLat;
    private double minLng;
    private double maxLng;
    private int minZoom;
    private int maxZoom;

    public TaskCreateEntity() {
        this.zoomList = new ArrayList<>();
    }

    public TaskCreateEntity(String url, String savePath, List<Integer> zoomList, 
                          String polygon, String mapType, String imgType, 
                          String tileName, boolean isMerge, boolean isCover) {
        this.url = url;
        this.savePath = savePath;
        this.zoomList = zoomList != null ? zoomList : new ArrayList<>();
        this.polygon = polygon;
        this.mapType = mapType;
        this.imgType = imgType;
        this.tileName = tileName;
        this.isMerge = isMerge;
        this.isCover = isCover;
    }

    // Getter和Setter方法
    @JsonProperty("url")
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    @JsonProperty("savePath")
    public String getSavePath() { return savePath; }
    public void setSavePath(String savePath) { this.savePath = savePath; }

    @JsonProperty("zoomList")
    public List<Integer> getZoomList() { return zoomList; }
    public void setZoomList(List<Integer> zoomList) { this.zoomList = zoomList; }

    @JsonProperty("polygon")
    public String getPolygon() { return polygon; }
    public void setPolygon(String polygon) { this.polygon = polygon; }

    @JsonProperty("mapType")
    public String getMapType() { return mapType; }
    public void setMapType(String mapType) { this.mapType = mapType; }

    @JsonProperty("imgType")
    public String getImgType() { return imgType; }
    public void setImgType(String imgType) { this.imgType = imgType; }

    @JsonProperty("tileName")
    public String getTileName() { return tileName; }
    public void setTileName(String tileName) { this.tileName = tileName; }

    @JsonProperty("isMerge")
    public boolean isMerge() { return isMerge; }
    public void setMerge(boolean merge) { isMerge = merge; }

    @JsonProperty("isCover")
    public boolean isCover() { return isCover; }
    public void setCover(boolean cover) { isCover = cover; }

    // 坐标范围配置（与前端保持一致）
    @JsonProperty("minLat")
    public double getMinLat() { return minLat; }
    public void setMinLat(double minLat) { this.minLat = minLat; }

    @JsonProperty("maxLat")
    public double getMaxLat() { return maxLat; }
    public void setMaxLat(double maxLat) { this.maxLat = maxLat; }

    @JsonProperty("minLng")
    public double getMinLng() { return minLng; }
    public void setMinLng(double minLng) { this.minLng = minLng; }

    @JsonProperty("maxLng")
    public double getMaxLng() { return maxLng; }
    public void setMaxLng(double maxLng) { this.maxLng = maxLng; }

    @JsonProperty("minZoom")
    public int getMinZoom() { return minZoom; }
    public void setMinZoom(int minZoom) { this.minZoom = minZoom; }

    @JsonProperty("maxZoom")
    public int getMaxZoom() { return maxZoom; }
    public void setMaxZoom(int maxZoom) { this.maxZoom = maxZoom; }

    // 便捷方法：从zoomList设置min/maxZoom
    public void updateZoomRange() {
        if (zoomList != null && !zoomList.isEmpty()) {
            this.minZoom = zoomList.stream().min(Integer::compareTo).orElse(1);
            this.maxZoom = zoomList.stream().max(Integer::compareTo).orElse(20);
        }
    }

    @Override
    public String toString() {
        return "TaskCreateEntity{" +
                "url='" + url + '\'' +
                ", savePath='" + savePath + '\'' +
                ", zoomList=" + zoomList +
                ", polygon='" + polygon + '\'' +
                ", mapType='" + mapType + '\'' +
                ", imgType='" + imgType + '\'' +
                ", tileName='" + tileName + '\'' +
                ", isMerge=" + isMerge +
                ", isCover=" + isCover +
                ", minLat=" + minLat +
                ", maxLat=" + maxLat +
                ", minLng=" + minLng +
                ", maxLng=" + maxLng +
                ", minZoom=" + minZoom +
                ", maxZoom=" + maxZoom +
                '}';
    }
}