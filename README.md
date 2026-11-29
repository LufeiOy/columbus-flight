# columbus-flight

一个纯静态的第一人称飞行网页。你可以在俄亥俄州 Columbus 上空悬停、加速并自由转向，也可以从地标列表直达市中心、Scioto 河滨、Ohio Stadium 和 German Village。

## 部署到 GitHub Pages

1. 将项目文件上传到你的 GitHub 仓库，保留 `docs/` 目录和其中的 `.nojekyll`。
2. 打开仓库的 **Settings → Pages**，选择 **Deploy from a branch**，分支选 `main`，目录选 `/docs`，然后保存。
3. 部署完成后打开 Pages 提供的网址，项目站点通常是 `https://用户名.github.io/仓库名/`。

Cesium、航拍影像和演示建筑数据已随站点一起打包。无需安装依赖、运行构建或维护后端。若要在本机试飞，在项目根目录运行：

```sh
python3 -m http.server 8000 --directory docs
```

随后访问 `http://localhost:8000/`。浏览器需要启用 WebGL，请通过 HTTP 或 HTTPS 访问。

## 飞行操作

| 输入 | 动作 |
| --- | --- |
| W / A / S / D 或方向键 | 前后左右飞行 |
| 空格 / Q | 上升 / 下降 |
| Shift | 加速 |
| 按住鼠标拖动 | 改变视角 |
| Esc | 返回开始界面 |
| 地标按钮 / 复位 | 跳转到指定地标 / 返回市中心起飞点 |

触屏设备点击「开始飞行」后，可拖动地图转向并按住屏幕上的飞行按钮。速度表显示水平和垂直合成速度。高度以本地参考地面为基准，实景模式的读数是估算值。飞行范围是预设的 Columbus 都市区矩形。

## 地图模式

- **航拍 + 3D 建筑**默认开启，使用 Ohio OSIP 航拍覆盖飞行范围，市中心影像分辨率更高。中心区与主要地标附近的建筑由 Franklin County 轮廓及高度数据生成。
- **Google 实景 3D**串流带摄影贴图的 3D 网格。细节取决于 Google 的覆盖情况。启用 Google Cloud 项目的 **Map Tiles API** 并绑定结算账号，创建一个浏览器 API Key。将 Key 的网站来源限制为你的 Pages 主机（例如 `https://yourname.github.io/*`），并设置 API 限制为 **Map Tiles API**。部署前可将这个受限浏览器 Key 写入 `docs/config.js`，或在网页「地图模式」中临时输入。用户临时输入的 Key 不会写入浏览器存储。站点配置的浏览器 Key 对访问者可见，请使用网站限制并设置用量配额。

## 地图与影像来源

- [Ohio Statewide Imagery Program](https://gis1.oit.ohio.gov/geodatadownload/) · 航拍底图
- [Franklin County Auditor GIS](https://gis.franklincountyohio.gov/hosting/rest/services/BaseMap/Reference_Data/FeatureServer/1) · 建筑轮廓与高度
- [MemeGod27 / Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Columbus_from_the_air.jpg) · 加载时的航拍图，CC0
- [Google Photorealistic 3D Tiles](https://developers.google.com/maps/documentation/tile/3d-tiles) · 可选摄影测量网格
- [CesiumJS 1.131.0 及第三方许可证](docs/assets/Cesium/LICENSE.md)
