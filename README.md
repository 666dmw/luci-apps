# 网速测试 · luci-app-netspeedtest

直接基于 [muink/luci-app-netspeedtest](https://github.com/muink/luci-app-netspeedtest) 的上游源码修改。保留网页测速和 iperf3，路由端测速可选出口和服务器，调整了架构识别和服务器列表。

安装后进入 **网络 → 网速测试**。网页测速无需安装 Ookla。路由端测速按需下载客户端，ARM64 版会校验 Ookla 1.2.0.84 的 SHA-256。仓库不含客户端二进制文件。

[MIT](LICENSE)

## 加入编译

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。若已有同名软件包，请只保留一份。

```sh
git clone --depth 1 --branch netspeedtest https://github.com/666dmw/luci-apps.git package/luci-app-netspeedtest
make menuconfig
```

在 **LuCI → Applications** 中选中 `luci-app-netspeedtest`。

[返回插件合集](https://github.com/666dmw/luci-apps/tree/main)
