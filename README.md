# luci-app-waninfo

SR1010 双 WAN 线路信息、分线路测速与 mwan3 主备切换。

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。

```sh
git clone --depth 1 --branch waninfo https://github.com/666dmw/luci-apps.git package/luci-app-waninfo
echo 'CONFIG_PACKAGE_luci-app-waninfo=y' >> .config
make defconfig
```

请先创建 `wan` 和 `wan2`，为两个接口设置不同的跃点数。应用主备方案会覆盖 `/etc/config/mwan3` 并重启 mwan3。首次备份路径为 `/etc/mwan3.pre-sr1010`，请另外保留自定义策略。

若已引入 [main 分支](https://github.com/666dmw/luci-apps)，无需重复添加。
