"use client"

import { useState } from "react"
import { MapDownloader } from "@/components/map-downloader"
import { TilePreview } from "@/components/tile-preview"
import { Button } from "@/components/ui/button"
import { Download, Eye } from "lucide-react"

export default function Home() {
  const [activeTab, setActiveTab] = useState<"download" | "preview">("download")

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* 导航标签 */}
      <div className="container mx-auto px-6 py-4">
        <div className="flex space-x-4">
          <Button
            onClick={() => setActiveTab("download")}
            variant={activeTab === "download" ? "default" : "outline"}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            地图下载
          </Button>
          <Button
            onClick={() => setActiveTab("preview")}
            variant={activeTab === "preview" ? "default" : "outline"}
            className="flex items-center gap-2"
          >
            <Eye className="h-4 w-4" />
            瓦片预览
          </Button>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="container mx-auto px-6 pb-6">
        {activeTab === "download" ? <MapDownloader /> : <TilePreview />}
      </div>
    </div>
  )
}