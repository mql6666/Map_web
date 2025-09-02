"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { MapPin, Download, Settings, Layers, Zap, Pause, Play, Square } from "lucide-react"
import { createTask, getTasks, startTask, pauseTask, cancelTask, TaskCreateEntity, TaskStatus } from "@/lib/api"

export function MapDownloader() {
  // 表单状态
  const [north, setNorth] = useState<string>("39.9042")
  const [south, setSouth] = useState<string>("39.9000")
  const [west, setWest] = useState<string>("116.4074")
  const [east, setEast] = useState<string>("116.4100")
  const [minZoom, setMinZoom] = useState<string>("10")
  const [maxZoom, setMaxZoom] = useState<string>("12")
  const [mapType, setMapType] = useState<string>("osm")
  const [outputPath, setOutputPath] = useState<string>("C:\\MapDownloads")
  const [threads, setThreads] = useState<string>("4")
  const [format, setFormat] = useState<string>("png")
  
  // 下载状态
  const [isDownloading, setIsDownloading] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const [downloadedTiles, setDownloadedTiles] = useState(0)
  const [totalTiles, setTotalTiles] = useState(0)
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null)
  
  // 任务列表
  const [tasks, setTasks] = useState<TaskStatus[]>([])

  // 计算预计瓦片数
  const calculateEstimatedTiles = () => {
    if (!north || !south || !west || !east || !minZoom || !maxZoom) {
      return 0;
    }
    
    const minLat = parseFloat(south);
    const maxLat = parseFloat(north);
    const minLng = parseFloat(west);
    const maxLng = parseFloat(east);
    const minZ = parseInt(minZoom);
    const maxZ = parseInt(maxZoom);
    
    let totalTiles = 0;
    for (let zoom = minZ; zoom <= maxZ; zoom++) {
      const tilesPerSide = Math.pow(2, zoom);
      
      // 计算经度范围的瓦片数
      const minX = Math.floor((minLng + 180) / 360 * tilesPerSide);
      const maxX = Math.floor((maxLng + 180) / 360 * tilesPerSide);
      
      // 计算纬度范围的瓦片数
      const latRad1 = minLat * Math.PI / 180;
      const latRad2 = maxLat * Math.PI / 180;
      const minY = Math.floor((1 - Math.log(Math.tan(latRad1) + 1 / Math.cos(latRad1)) / Math.PI) / 2 * tilesPerSide);
      const maxY = Math.floor((1 - Math.log(Math.tan(latRad2) + 1 / Math.cos(latRad2)) / Math.PI) / 2 * tilesPerSide);
      
      // 修复 minY > maxY 的情况
      const actualMinY = Math.min(minY, maxY);
      const actualMaxY = Math.max(minY, maxY);
      
      const xTiles = Math.max(0, maxX - minX + 1);
      const yTiles = Math.max(0, actualMaxY - actualMinY + 1);
      totalTiles += xTiles * yTiles;
    }
    
    return totalTiles;
  };

  // 计算预计大小 (假设每个瓦片约15KB)
  const calculateEstimatedSize = () => {
    const tiles = calculateEstimatedTiles();
    const sizeInKB = tiles * 15;
    
    if (sizeInKB < 1024) {
      return `${sizeInKB} KB`;
    } else if (sizeInKB < 1024 * 1024) {
      return `${(sizeInKB / 1024).toFixed(1)} MB`;
    } else {
      return `${(sizeInKB / (1024 * 1024)).toFixed(1)} GB`;
    }
  };

  // 计算预计时间 (根据并发线程数和延迟计算)
  const calculateEstimatedTime = () => {
    const tiles = calculateEstimatedTiles();
    const threadCount = parseInt(threads);
    // 假设每个请求平均需要200ms (包括网络延迟和处理时间)
    const avgTimePerTile = 200; // ms
    // 计算总时间 (ms)
    const totalTimeMs = (tiles * avgTimePerTile) / threadCount;
    // 转换为秒
    const seconds = totalTimeMs / 1000;
    
    if (seconds < 60) {
      return `${Math.round(seconds)} 秒`;
    } else if (seconds < 3600) {
      return `${Math.round(seconds / 60)} 分钟`;
    } else {
      return `${(seconds / 3600).toFixed(1)} 小时`;
    }
  };

  // 获取任务状态的函数
  const fetchTasks = async () => {
    try {
      const taskList = await getTasks();
      setTasks(taskList);
      
      // 更新当前任务的状态
      if (currentTaskId) {
        const currentTask = taskList.find(task => task.taskId === currentTaskId);
        if (currentTask) {
          // 更新进度
          setProgress(currentTask.progress * 100);
          
          // 更新下载状态
          if (currentTask.status === "DOWNLOADING") {
            setIsDownloading(true);
            setIsPaused(false);
          } else if (currentTask.status === "PAUSED") {
            setIsDownloading(true);
            setIsPaused(true);
          } else if (currentTask.status === "COMPLETED" || currentTask.status === "CANCELLED" || currentTask.status === "FAILED") {
            setIsDownloading(false);
            setIsPaused(false);
            setCurrentTaskId(null);
          }
        }
      }
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
    }
  };

  // 定期获取任务状态
  useEffect(() => {
    // 立即获取一次任务状态
    fetchTasks();
    
    // 设置定时器定期获取任务状态
    const interval = setInterval(() => {
      fetchTasks();
    }, 2000); // 每2秒获取一次任务状态

    return () => clearInterval(interval);
  }, [currentTaskId]);

  // 开始下载
  const handleStartDownload = async () => {
    try {
      // 验证输入参数
      if (!north || !south || !west || !east || !minZoom || !maxZoom) {
        alert("请填写所有必需的参数");
        return;
      }

      const taskData: TaskCreateEntity = {
        savePath: outputPath,
        mapType: mapType,
        isCover: true,
        minLat: parseFloat(south),
        maxLat: parseFloat(north),
        minLng: parseFloat(west),
        maxLng: parseFloat(east),
        minZoom: parseInt(minZoom),
        maxZoom: parseInt(maxZoom)
      };

      // 参数验证
      if (taskData.minLat >= taskData.maxLat) {
        alert("南纬必须小于北纬");
        return;
      }
      
      if (taskData.minLng >= taskData.maxLng) {
        alert("西经必须小于东经");
        return;
      }
      
      if (taskData.minZoom > taskData.maxZoom) {
        alert("最小缩放级别不能大于最大缩放级别");
        return;
      }

      console.log("Sending task data:", taskData); // 添加日志以便调试

      const taskId = await createTask(taskData);
      console.log("Task created with ID:", taskId);
      setCurrentTaskId(taskId);
      setIsDownloading(true);
      setIsPaused(false);
      
      // 立即获取一次任务状态
      setTimeout(() => {
        fetchTasks();
      }, 500);
    } catch (error) {
      console.error("Failed to start download:", error);
      alert("Failed to start download: " + (error as Error).message);
    }
  };

  // 暂停/继续下载
  const handlePauseResume = async () => {
    if (!currentTaskId) return;
    
    try {
      if (isPaused) {
        await startTask(currentTaskId);
      } else {
        await pauseTask(currentTaskId);
      }
      setIsPaused(!isPaused);
      
      // 立即获取一次任务状态
      setTimeout(() => {
        fetchTasks();
      }, 500);
    } catch (error) {
      console.error("Failed to pause/resume task:", error);
      alert("Failed to control task: " + (error as Error).message);
    }
  };

  // 停止下载
  const handleStop = async () => {
    if (!currentTaskId) return;
    
    try {
      await cancelTask(currentTaskId);
      setIsDownloading(false);
      setIsPaused(false);
      setProgress(0);
      setCurrentTaskId(null);
      
      // 立即获取一次任务状态
      setTimeout(() => {
        fetchTasks();
      }, 500);
    } catch (error) {
      console.error("Failed to stop task:", error);
      alert("Failed to stop task: " + (error as Error).message);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-blue-500 rounded-lg">
            <MapPin className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">地图瓦片下载器</h1>
        </div>
        <p className="text-slate-600">高效下载和管理地图瓦片数据</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 主要配置区域 */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-blue-500" />
                下载配置
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="area" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="area">区域选择</TabsTrigger>
                  <TabsTrigger value="layers">图层设置</TabsTrigger>
                  <TabsTrigger value="advanced">高级选项</TabsTrigger>
                </TabsList>

                <TabsContent value="area" className="space-y-4 mt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="north">北纬</Label>
                      <Input 
                        id="north" 
                        placeholder="39.9042" 
                        value={north}
                        onChange={(e) => setNorth(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="south">南纬</Label>
                      <Input 
                        id="south" 
                        placeholder="39.9000" 
                        value={south}
                        onChange={(e) => setSouth(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="west">西经</Label>
                      <Input 
                        id="west" 
                        placeholder="116.4074" 
                        value={west}
                        onChange={(e) => setWest(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="east">东经</Label>
                      <Input 
                        id="east" 
                        placeholder="116.4100" 
                        value={east}
                        onChange={(e) => setEast(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="minZoom">最小缩放级别</Label>
                      <Select value={minZoom} onValueChange={setMinZoom}>
                        <SelectTrigger>
                          <SelectValue placeholder="选择级别" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 19 }, (_, i) => (
                            <SelectItem key={i} value={i.toString()}>
                              {i}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="maxZoom">最大缩放级别</Label>
                      <Select value={maxZoom} onValueChange={setMaxZoom}>
                        <SelectTrigger>
                          <SelectValue placeholder="选择级别" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 19 }, (_, i) => (
                            <SelectItem key={i} value={i.toString()}>
                              {i}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="layers" className="space-y-4 mt-6">
                  <div className="space-y-2">
                    <Label>地图服务提供商</Label>
                    <Select value={mapType} onValueChange={setMapType}>
                      <SelectTrigger>
                        <SelectValue placeholder="选择地图服务" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="osm">OpenStreetMap</SelectItem>
                        <SelectItem value="google">Google Maps</SelectItem>
                        <SelectItem value="satellite">Google Satellite</SelectItem>
                        <SelectItem value="terrain">Google Terrain</SelectItem>
                        <SelectItem value="bing">Bing Maps</SelectItem>
                        <SelectItem value="tianditu_vec">天地图矢量</SelectItem>
                        <SelectItem value="tianditu_img">天地图影像</SelectItem>
                        <SelectItem value="tianditu_ter">天地图地形</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>图层类型</Label>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary" className="cursor-pointer hover:bg-blue-100">
                        <Layers className="h-3 w-3 mr-1" />
                        标准地图
                      </Badge>
                      <Badge variant="outline" className="cursor-pointer hover:bg-blue-50">
                        <Layers className="h-3 w-3 mr-1" />
                        卫星图像
                      </Badge>
                      <Badge variant="outline" className="cursor-pointer hover:bg-blue-50">
                        <Layers className="h-3 w-3 mr-1" />
                        地形图
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customUrl">自定义瓦片URL</Label>
                    <Input
                      id="customUrl"
                      placeholder="https://example.com/{z}/{x}/{y}.png"
                      className="font-mono text-sm"
                      disabled
                    />
                  </div>
                </TabsContent>

                <TabsContent value="advanced" className="space-y-4 mt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="threads">并发线程数</Label>
                      <Select value={threads} onValueChange={setThreads}>
                        <SelectTrigger>
                          <SelectValue placeholder="4" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1</SelectItem>
                          <SelectItem value="2">2</SelectItem>
                          <SelectItem value="4">4</SelectItem>
                          <SelectItem value="8">8</SelectItem>
                          <SelectItem value="16">16</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="delay">请求延迟 (ms)</Label>
                      <Input id="delay" placeholder="100" type="number" disabled />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="outputPath">输出路径</Label>
                    <div className="flex gap-2">
                      <Input 
                        id="outputPath" 
                        placeholder="C:\MapDownloads" 
                        className="flex-1" 
                        value={outputPath}
                        onChange={(e) => setOutputPath(e.target.value)}
                      />
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => {
                          // 提示用户输入路径或使用默认路径
                          alert("请输入一个有效的本地路径，例如: C:\\MapDownloads\\tiles");
                        }}
                      >
                        ?
                      </Button>
                    </div>
                    <p className="text-xs text-slate-500">
                      请输入一个有效的本地路径，任务将在后端服务器上执行
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="format">文件格式</Label>
                    <Select value={format} onValueChange={setFormat}>
                      <SelectTrigger>
                        <SelectValue placeholder="PNG" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="png">PNG</SelectItem>
                        <SelectItem value="jpg">JPEG</SelectItem>
                        <SelectItem value="webp">WebP</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* 下载控制 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  {!isDownloading ? (
                    <Button 
                      onClick={handleStartDownload} 
                      className="bg-blue-500 hover:bg-blue-600"
                      disabled={!north || !south || !west || !east || !minZoom || !maxZoom}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      开始下载
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        onClick={handlePauseResume}
                        variant="outline"
                        className={isPaused ? "text-green-600 border-green-200" : "text-orange-600 border-orange-200"}
                      >
                        {isPaused ? <Play className="h-4 w-4 mr-2" /> : <Pause className="h-4 w-4 mr-2" />}
                        {isPaused ? "继续" : "暂停"}
                      </Button>
                      <Button
                        onClick={handleStop}
                        variant="outline"
                        className="text-red-600 border-red-200 bg-transparent"
                      >
                        <Square className="h-4 w-4 mr-2" />
                        停止
                      </Button>
                    </div>
                  )}
                </div>

                {isDownloading && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Zap className="h-4 w-4 text-blue-500" />
                    <span>
                      {Math.round(progress * calculateEstimatedTiles() / 100)} / {calculateEstimatedTiles()} 瓦片
                    </span>
                  </div>
                )}
              </div>

              {isDownloading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>下载进度</span>
                    <span>{progress.toFixed(1)}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 侧边栏信息 */}
        <div className="space-y-6">
          {/* 预览信息 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">下载预览</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="aspect-square bg-slate-100 rounded-lg flex items-center justify-center">
                <div className="text-center text-slate-500">
                  <MapPin className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">区域预览</p>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">预计瓦片数:</span>
                  <span className="font-medium">{calculateEstimatedTiles().toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">预计大小:</span>
                  <span className="font-medium">{calculateEstimatedSize()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">预计时间:</span>
                  <span className="font-medium">{calculateEstimatedTime()}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 下载历史 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">最近下载</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {tasks.length > 0 ? (
                  tasks.slice(-5).map((task) => ( // 只显示最近5个任务
                    <div key={task.taskId} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                      <div>
                        <p className="font-medium text-sm">{task.entity.mapType}</p>
                        <p className="text-xs text-slate-500">
                          缩放: {task.entity.minZoom}-{task.entity.maxZoom} | 
                          进度: {(task.progress * 100).toFixed(1)}%
                        </p>
                      </div>
                      <Badge 
                        variant={
                          task.status === "COMPLETED" ? "default" : 
                          task.status === "DOWNLOADING" ? "secondary" : 
                          task.status === "PAUSED" ? "outline" : 
                          task.status === "FAILED" ? "destructive" :
                          "secondary"
                        } 
                        className="text-xs"
                      >
                        {task.status === "PENDING" && "待处理"}
                        {task.status === "DOWNLOADING" && "下载中"}
                        {task.status === "PAUSED" && "已暂停"}
                        {task.status === "COMPLETED" && "已完成"}
                        {task.status === "CANCELLED" && "已取消"}
                        {task.status === "FAILED" && "失败"}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 text-sm text-center py-4">暂无下载任务</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}