'use strict';
'require view';
'require fs';
'require ui';
'require rpc';

var listInterfaces = rpc.declare({
	object: 'network.interface',
	method: 'dump',
	expect: { interface: [] }
});

// Ookla 测速耗时较长，放宽 RPC 超时
if (typeof L !== 'undefined') { L.env.rpctimeout = 180; }

var NL = String.fromCharCode(10);
var TAB = String.fromCharCode(9);

return view.extend({
	load: function() {
		return Promise.all([
			L.resolveDefault(fs.exec('/usr/bin/waninfo'), {}),
			L.resolveDefault(listInterfaces(), [])
		]);
	},

	render: function(data) {
		var rows = (data[0].stdout || '').split(NL)
			.map(function(l) { return l.split(TAB); })
			.filter(function(f) { return f.length >= 8; });
		var first = rows[0] ? rows[0][0] : 'wan';
		var second = rows[1] ? rows[1][0] : 'wan2';
		var names = data[1].filter(function(net) {
			return /^[A-Za-z0-9_]+$/.test(net.interface || '') &&
				!['loopback', 'default', 'bg', 'globals', 'wan_m1_w1', 'wan2_m2_w1', 'failover', 'default_rule_v4'].includes(net.interface) &&
				!['dhcpv6', '6in4', '6to4', '6rd'].includes(net.proto);
		}).map(function(net) { return net.interface; }).sort();

		function selector(current, label) {
			var choices = names.slice();
			if (choices.indexOf(current) < 0) choices.unshift(current);
			var element = E('select', { 'class': 'cbi-input-select', 'aria-label': label },
				choices.map(function(name) { return E('option', { value: name }, name); }));
			element.value = current;
			return element;
		}

		var primary = selector(first, 'WAN1');
		var backup = selector(second, 'WAN2');

		function applyPair() {
			var a = primary.value;
			var b = backup.value;
			if (!a || !b || a === b)
				return ui.addNotification(null, E('p', {}, '请选择两个不同的接口。'), 'warning');
			if (!confirm('将用 ' + a + '（主）和 ' + b + '（备）替换当前 mwan3 配置并重启服务。' +
				'首次应用前会备份至 /etc/mwan3.pre-waninfo。已有自定义策略请先单独备份。继续吗？')) return;
			return fs.exec('/usr/bin/waninfo', ['apply', a, b]).then(function(r) {
				if (r.code) return ui.addNotification(null, E('p', {}, r.stdout || '应用失败'), 'error');
				window.location.reload();
			}).catch(function(err) {
				ui.addNotification(null, E('p', {}, '应用失败 ' + err), 'error');
			});
		}

		var badge = function(up) {
			var ok = (up === '在线');
			return E('span', {
				style: 'padding:2px 8px;border-radius:10px;font-size:12px;color:#fff;background:' +
					(ok ? '#0a7d32' : '#c0392b')
			}, up);
		};

		var row = function(f) {
			// f: iface name role up ip gw isp pub
			return E('tr', { class: 'tr' }, [
				E('td', { class: 'td' }, [
					E('strong', {}, f[1] + ' · ' + f[0]),
					E('div', { style: 'color:#888;font-size:12px' }, f[2])
				]),
				E('td', { class: 'td' }, badge(f[3])),
				E('td', { class: 'td' }, f[4]),
				E('td', { class: 'td' }, f[5]),
				E('td', { class: 'td' }, f[6]),
				E('td', { class: 'td' }, f[7])
			]);
		};

		var refresh = function() {
			ui.showModal('刷新中', [ E('p', { class: 'spinning' }, '正在重新探测线路…') ]);
			return fs.exec('/usr/bin/waninfo', [ 'refresh' ]).then(function() {
				window.location.reload();
			}).catch(function() {
				ui.hideModal();
			});
		};

		var toggle = function() {
			if (primary.value !== first || backup.value !== second)
				return ui.addNotification(null, E('p', {}, '所选接口尚未应用，请先应用主备方案或恢复原选择。'), 'warning');
			if (!confirm('确定切换主备线路？\n\n切换后 mwan3 会重启策略，正在连接会短暂中断。'))
				return;
			ui.showModal('切换中', [ E('p', { class: 'spinning' }, '正在交换主备优先级…') ]);
			return fs.exec('/usr/bin/waninfo', [ 'toggle' ]).then(function(r) {
				if (r.code) { ui.hideModal(); ui.addNotification(null,E('p',{},r.stdout || '切换失败')); return; }
				window.location.reload();
			}).catch(function(e) {
				ui.hideModal();
				ui.addNotification(null, E('p', {}, '切换失败：' + e));
			});
		};

		var speedtest = function(iface, label, mode) {
			mode = mode || 'both';

			var title = (mode === 'up') ? '测上行' : (mode === 'down' ? '测下行' : '测上下行');
			var how = (mode === 'up') ? 'Ookla' :
				(mode === 'down' ? 'Cloudflare' : 'Cloudflare + Ookla');
			var wait = (mode === 'down') ? '约 12 秒' : (mode === 'up' ? '约 25 秒' : '约 35 秒');
			var maxTries = (mode === 'down') ? 15 : (mode === 'up' ? 30 : 40);

			var done = function(ok, msg) {
				ui.hideModal();
				ui.addNotification(null, E('p', {}, msg), ok ? 'info' : 'danger');
			};

			ui.showModal('测速中', [ E('p', { class: 'spinning' },
				'正在通过 ' + label + ' ' + title + '（' + how + '），' + wait + '…') ]);

			return fs.exec('/usr/bin/netspeed', [ 'bg', iface, '8', '4', mode ]).then(function(r) {
				if (r.code) return done(false, r.stdout || '测速启动失败');
				var tries = 0;

				var check = function() {
					tries++;

					return fs.read('/tmp/netspeed.result').then(function(txt) {
						txt = (txt || '').trim();

						// 接口不可用，立即报错，不重试
						if (txt.indexOf('接口无') >= 0) {
							done(false, label + '：线路未连接（无 IPv4 地址），无法测速');
							return;
						}

						var f = txt.split(String.fromCharCode(9));
						var hasNum = f[0] === iface && f.length >= 5 &&
							!isNaN(parseFloat(f[1])) && !isNaN(parseFloat(f[3])) &&
							(parseFloat(f[1]) + parseFloat(f[3]) > 0);

						if (hasNum) {
							var msg;
							if (mode === 'up')
								msg = label + ' 上行 ' + f[3] + ' Mbps（' + f[4] + ' MB/s）';
							else if (mode === 'down')
								msg = label + ' 下行 ' + f[1] + ' Mbps（' + f[2] + ' MB/s）';
							else
								msg = label + '：下行 ' + f[1] + ' Mbps（' + f[2] + ' MB/s），上行 ' + f[3] + ' Mbps（' + f[4] + ' MB/s）';
							done(true, msg);
							return;
						}

						if (tries > maxTries) {
							done(false, '测速超时（' + label + '）' + (txt ? '，最后输出：' + txt.substr(0, 80) : ''));
							return;
						}

						return new Promise(function(r) { setTimeout(r, 2000); }).then(check);
					}).catch(function() {
						if (tries > maxTries) { done(false, '测速超时（' + label + '）'); return; }
						return new Promise(function(r) { setTimeout(r, 2000); }).then(check);
					});
				};

				return new Promise(function(r) { setTimeout(r, 3000); }).then(check);
			}).catch(function(err) {
				done(false, '测速启动失败：' + err);
			});
		}

		var body = rows.length
			? rows.map(row)
			: [ E('tr', {}, [ E('td', { colspan: 6, style: 'color:#c00;padding:12px' }, '未取到线路信息') ]) ];

		return E('div', { class: 'cbi-map' }, [
			E('h2', { name: 'content' }, '线路信息'),
			E('div', { class: 'cbi-section' }, [
				E('div', { class: 'cbi-section-node' }, [
					E('table', { class: 'table' }, [
						E('tr', { class: 'tr table-titles' }, [
							E('th', { class: 'th' }, '线路'),
							E('th', { class: 'th' }, '状态'),
							E('th', { class: 'th' }, '接口 IP'),
							E('th', { class: 'th' }, '下一跳网关'),
							E('th', { class: 'th' }, '运营商'),
							E('th', { class: 'th' }, '公网 IP')
						])
					].concat(body))
				]),
				E('div', { class: 'cbi-section-node' }, [
					E('p', { style: 'color:#888;font-size:12px' },
						'线路状态和测速使用表中接口。运营商与公网 IP 缓存 10 分钟。'),
					E('h3', {}, '配置双 WAN 主备'),
					E('p', {}, '请先给两个 IPv4 接口设置不同跃点数。应用时 WAN1 优先，WAN2 备用。'),
					E('label', {}, ['WAN1 ', primary]), ' ',
					E('label', {}, ['WAN2 ', backup]), ' ',
					E('button', {
						class: 'btn cbi-button cbi-button-apply',
						click: ui.createHandlerFn(this, applyPair)
					}, '应用主备方案')
				])
			]),
			E('div', { class: 'cbi-page-actions' }, [
				E('button', {
					class: 'btn cbi-button cbi-button-negative',
					click: ui.createHandlerFn(this, toggle),
					style: 'font-weight:bold'
				}, '一键切换主备'),
				' ',
				E('button', {
					class: 'btn cbi-button cbi-button-action',
					click: ui.createHandlerFn(this, function() { return speedtest(first, 'WAN1 · ' + first, 'down'); })
				}, '测下行 WAN1'),
				' ',
				E('button', {
					class: 'btn cbi-button cbi-button-action',
					click: ui.createHandlerFn(this, function() { return speedtest(second, 'WAN2 · ' + second, 'down'); })
				}, '测下行 WAN2'),
				' ',
				E('button', {
					class: 'btn cbi-button cbi-button-add',
					click: ui.createHandlerFn(this, function() { return speedtest(first, 'WAN1 · ' + first, 'up'); })
				}, '测上行 WAN1'),
				' ',
				E('button', {
					class: 'btn cbi-button cbi-button-add',
					click: ui.createHandlerFn(this, function() { return speedtest(second, 'WAN2 · ' + second, 'up'); })
				}, '测上行 WAN2'),
				' ',
				E('button', {
					class: 'btn cbi-button',
					click: ui.createHandlerFn(this, refresh)
				}, '重新探测')
			])
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
