# Map Web - 地图下载工具Web版

这是一个基于Spring Boot的Web应用程序，用于下载各种在线地图瓦片。

## 功能特性

- 支持多种地图源（Google Maps, OpenStreetMap, Bing Maps, 天地图等）
- 可视化地图界面，支持绘制下载区域
- 可配置下载参数（缩放级别、保存路径等）
- 多任务管理（创建、启动、暂停、取消任务）
- 实时进度显示

## 技术栈

- 后端：Spring Boot 2.7
- 前端：Next.js + React + Tailwind CSS
- Thymeleaf 模板引擎（用于测试页面）
- OpenLayers 6 地图库
- Bootstrap 5 前端框架
- Apache HttpClient 网络请求
- Maven 构建工具

## 系统要求

- Java 11 或更高版本
- Maven 3.6 或更高版本
- Node.js 14 或更高版本
- npm 或 yarn

## 构建和运行

### 后端服务

1. 克隆项目到本地
2. 进入项目目录
3. 使用Maven构建项目：
   ```bash
   mvn clean package
   ```
4. 运行应用程序：
   ```bash
   java -jar target/map-web-1.0.0.jar
   ```
5. 后端服务将在 http://localhost:8080 启动

### 前端服务

1. 进入 `map-tile-downloader` 目录
2. 安装依赖：
   ```bash
   npm install
   ```
3. 启动开发服务器：
   ```bash
   npm run dev
   ```
4. 前端服务将在 http://localhost:3000 启动

### 快捷启动脚本

项目提供了两个快捷启动脚本：
- `start-backend.bat`：启动后端服务
- `start-frontend.bat`：启动前端服务

## 使用说明

1. 首先启动后端服务
2. 然后启动前端服务
3. 在浏览器中访问 http://localhost:3000 使用前端界面
4. 或者访问 http://localhost:8080 使用传统的Thymeleaf界面

## API接口

后端提供以下REST API接口：

- `POST /api/tasks` - 创建下载任务
- `GET /api/tasks` - 获取所有任务状态
- `GET /api/tasks/{taskId}` - 获取单个任务状态
- `POST /api/tasks/{taskId}/start` - 开始任务
- `POST /api/tasks/{taskId}/pause` - 暂停任务
- `DELETE /api/tasks/{taskId}` - 取消任务

## 配置

应用程序的配置可以通过 `src/main/resources/application.properties` 文件进行修改。

## 许可证

本项目仅供学习和研究使用，请遵守相关地图服务的使用条款。