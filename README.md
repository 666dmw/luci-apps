# luci-app-waninfo

双 WAN 线路管理插件，适配 OpenWrt / ImmortalWrt 的 mwan3。由本仓库维护，最早可追溯到 [666dmw/ZWRT 的本地版本](https://github.com/666dmw/ZWRT/commit/1e71bb53608e43d37d4ad1760d383ed8e8621fd0)。

在 **网络 → 线路信息** 查看接口地址、下一跳、运营商及公网 IP，分别测量上下行，或切换主备优先级。依赖 mwan3、luci-app-mwan3、curl、CA 证书、jsonfilter 和 rpcd-mod-file。

## 设置主备线路

1. 在网络接口页准备两个 IPv4 接口并设置不同的跃点数。例如 `wan` 与 `wan2`，也可以是 `fiber` 与 `backup_4g`。
2. 选好 WAN1 和 WAN2。**应用主备方案会替换 `/etc/config/mwan3` 并重启服务**。首次应用会备份到 `/etc/mwan3.pre-waninfo`，旧版备份保持原样。自定义策略请另行备份。
3. 确认后默认 WAN1 优先，WAN2 故障接管。点击「一键切换主备」只交换两个成员的优先级。升级已有方案无需重新应用。

保留原有成员 ID `wan_m1_w1` 和 `wan2_m2_w1`，接口名从成员的 `interface` 字段读取。下行使用 Cloudflare，上行优先使用网速测试插件安装的 Ookla 客户端，缺少客户端或未返回有效结果时用 Cloudflare 估算。公网 IP 与运营商查询使用 ip-api.com，缓存 10 分钟。

## 加入编译

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。

```sh
git clone --depth 1 --branch waninfo https://github.com/666dmw/luci-apps.git package/luci-app-waninfo
echo 'CONFIG_PACKAGE_luci-app-waninfo=y' >> .config
make defconfig
```

若已引入 [main 分支](https://github.com/666dmw/luci-apps)，无需重复添加。
