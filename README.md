# 网速测试 · luci-app-netspeedtest

直接基于 [muink/luci-app-netspeedtest](https://github.com/muink/luci-app-netspeedtest) 的上游源码修改。保留网页测速和 iperf3，路由端测速可选出口和服务器，调整了架构识别和服务器列表。

适用于 OpenWrt / ImmortalWrt。安装后进入 **网络 → 网速测试**。可使用网页测速、iperf3 或在路由器上运行 Ookla。测速出口可选自定义名称的接口，也可走默认路由。

路由端按需下载 Ookla 客户端。优先读取固件的软件包架构，再参考内核架构。支持选择 `aarch64`、`x86_64`、`i386`、`armhf` 和 `armel`。无法确定架构时不预选客户端，尤其要核对 32 位 ARM 的浮点 ABI。没有兼容客户端时仍可使用网页测速和 iperf3。

依赖 LuCI、curl、iperf3、jsonfilter、jshn、rpcd-mod-file 和 CA 证书。仓库不含 Ookla 二进制文件。ARM64 版安装前校验 Ookla 1.2.0.84 的 SHA-256，其他架构通过官网获取下载地址。

[MIT](LICENSE)

## 加入编译

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。若已有同名软件包，请只保留一份。

```sh
git clone --depth 1 --branch netspeedtest https://github.com/666dmw/luci-apps.git package/luci-app-netspeedtest
make menuconfig
```

在 **LuCI → Applications** 中选中 `luci-app-netspeedtest`。

[返回插件合集](https://github.com/666dmw/luci-apps/tree/main)
