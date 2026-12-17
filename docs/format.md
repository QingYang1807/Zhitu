# 枝图 JSON 协议 v1

## 可编辑画布

完整文件根对象包含 `format: "zhitu/1"`、`title`、`nodes` 和 `edges`。节点、边共享唯一的字符串 ID 空间。坐标使用像素，原点不受窗口平移缩放影响，向右为 x 正方向，向下为 y 正方向。数组后面的图形画在前面的图形上方，连线在节点下方。

```json
{
  "format": "zhitu/1",
  "title": "反馈流转",
  "nodes": [
    {"id":"request","type":"round","text":"收集反馈","x":0,"y":0,"w":160,"h":80},
    {"id":"review","type":"diamond","text":"需要跟进？","x":260,"y":-20,"w":180,"h":120}
  ],
  "edges": [
    {"id":"submit","from":"request","to":"review","label":"提交","route":"straight","arrow":true}
  ]
}
```

- 节点必须给出 `id,type,x,y,w,h`。支持 rect、round、diamond、ellipse、triangle、hexagon、database、text、note、pen 和 image。pen 的 points 使用相对左上角的坐标对数组。image 的 src 使用 PNG 或 JPEG data URL。
- 节点的可选字段有 text、fill、align、icon、tape。边的 from 和 to 可以是节点 ID 或绝对坐标对。可选字段有 label、arrow、route（straight 或 elbow）和 start、end（auto、top、right、bottom、left）。
- 公共样式字段有 stroke、width、color、font、bold、dash、sketch、group。颜色使用六位十六进制字符串或者 none。width 是描边宽度，font 是字号。图标名、尺寸及输入检查见 [model.js](../web/model.js)。
- 完整文件默认新建画布。合并按 ID 更新，替换采用整个输入图。两种操作均先预览。

## AI 数据与增量

复制 AI 数据时还会添加 scope（all 或 selection）、revision 和 instructions。revision 来自当前整图内容，用于识别过时的修改。图片数据只提供 asset，本地画布中需要有对应的图片。跨设备交接时请使用含图片的完整 JSON。

回复采用 `zhitu/patch-1`。base 必须逐字复制最新 revision。下例适用于本仓库未改动的客服分流示例。

```json
{
  "format": "zhitu/patch-1",
  "base": "81b86795",
  "nodes": [{"id":"answer","text":"检索知识库并回答"}],
  "edges": [{"id":"yes","label":"可以"}],
  "remove": []
}
```

已有 ID 只需写变化字段，新 ID 需写全必填字段。只允许匹配版本的增量指定 remove。删除节点会删除仍与其连接的边。可在同一补丁内先把边改接到其他节点。导入会检查 ID 冲突、未知字段、非法坐标和缺失端点，在应用前列出实际变化。

选择范围决定发送哪些数据。增量针对当前整张画布校验，应用前请检查删除清单，包括选区外与删除对象相连的边。
