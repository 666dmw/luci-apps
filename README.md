# LuCI 插件

面向 OpenWrt / ImmortalWrt 的三个通用插件，支持整仓编译和单独引入。各插件独立运行，具体依赖见对应分支的 Makefile。

| 插件 | 来源 | 主要功能 |
| --- | --- | --- |
| [迅雷快鸟](https://github.com/666dmw/luci-apps/tree/xlnetacc) | [sensec/luci-app-xlnetacc](https://github.com/sensec/luci-app-xlnetacc) | 基于 [Talesxx 的 PR #26](https://github.com/sensec/luci-app-xlnetacc/pull/26)，增加中文状态页、可选源地址路由、断线恢复和提速通知。 |
| [网速测试](https://github.com/666dmw/luci-apps/tree/netspeedtest) | [muink/luci-app-netspeedtest](https://github.com/muink/luci-app-netspeedtest) | 保留网页测速和 iperf3，路由端测速可选出口和服务器，调整了架构识别和服务器列表。 |
| [WAN 线路信息](https://github.com/666dmw/luci-apps/tree/waninfo) | [本地定制](https://github.com/666dmw/ZWRT/commit/1e71bb53608e43d37d4ad1760d383ed8e8621fd0)，适配 mwan3 | 自选两条 IPv4 线路、查看线路信息、分线路测速、应用 mwan3 主备方案和切换主线路。 |

## 加入编译

`main` 包含三个插件。在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。

```sh
git clone --depth 1 --branch main https://github.com/666dmw/luci-apps.git package/666dmw
make menuconfig
```

在 **LuCI → Applications** 中选择所需插件。同名软件包只保留一份。

只编译一个插件时，使用 [xlnetacc](https://github.com/666dmw/luci-apps/tree/xlnetacc)、[waninfo](https://github.com/666dmw/luci-apps/tree/waninfo) 或 [netspeedtest](https://github.com/666dmw/luci-apps/tree/netspeedtest) 分支。单插件分支的根目录直接放置 `Makefile`。

## 使用说明

- **快鸟** 依赖 `luci-compat`，默认关闭，独立管理快鸟和通知服务。首次安装优先选择 `wan2`，仅有 `wan` 时选用 `wan`。自定义接口可手选。保留验证码登录、短时断线恢复及源地址路由。提速和验证码通知需另配微信推送的 PushPlus 渠道。
- **网速测试** 网页测速和 iperf3 可独立使用。路由端按需下载 Ookla，支持自定义出口。优先按固件软件包架构选择客户端，无法确认时请手动选择。ARM64 客户端安装前校验 SHA-256。
- **WAN 线路信息** 依赖 mwan3 和 luci-app-mwan3。原有 `wan` 和 `wan2` 方案可继续使用。自定义接口请先设置不同跃点数，再选择 WAN1 与 WAN2。**确认应用主备方案会替换 `/etc/config/mwan3` 并重启服务**。首次应用备份到 `/etc/mwan3.pre-waninfo`，请另行保存自定义策略。切换主备只交换成员优先级。

快鸟沿用 [GPL v2](luci-app-xlnetacc/LICENSE)，测速沿用 [MIT](luci-app-netspeedtest/LICENSE)。
