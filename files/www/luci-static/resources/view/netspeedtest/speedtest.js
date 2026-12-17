'use strict';
'require view';
'require poll';
'require dom';
'require fs';
'require rpc';
'require uci';
'require ui';
'require form';

const TestTimeout = 240 * 1000; // 4 Minutes
const ResultFile = '/tmp/speedtest_result';

var callDownloadOokla = rpc.declare({
	object: 'luci.netspeedtest',
	method: 'download_ookla',
	params: ['arch'],
	expect: { '': {} }
});

var callOoklaVerify = rpc.declare({
	object: 'luci.netspeedtest',
	method: 'ookla_verify',
	expect: { '': {} }
});

var callSystemArch = rpc.declare({
	object: 'luci.netspeedtest',
	method: 'system_arch',
	expect: { '': {} }
});

var callListServers = rpc.declare({
	object: 'luci.netspeedtest',
	method: 'list_servers',
	expect: { '': {} }
});

var callSpeedtest = rpc.declare({
	object: 'luci.netspeedtest',
	method: 'speedtest',
	params: ['server_id', 'iface'],
	expect: { '': {} }
});

// Prefer the userspace ABI. Kernel names such as armv8l do not imply ARM64.
function detectOoklaArch(pkg, kernel) {
	const arch = String(pkg || kernel || '').toLowerCase();
	if (/^(aarch64|arm64)(_|$)/.test(arch)) return 'aarch64';
	if (/^(x86_64|amd64)(_|$)/.test(arch)) return 'x86_64';
	if (/^(i[3-6]86|x86)(_|$)/.test(arch)) return 'i386';
	if (/^armhf(_|$)/.test(arch) || /^arm_.*(vfp|neon)/.test(arch)) return 'armhf';
	if (/^armel(_|$)/.test(arch) || /^arm_.*softfloat/.test(arch)) return 'armel';
	return '';
}

function getServerList() {
	if (!this.serverList) {
		this.serverList = callListServers().then((reply) => {
			if (!reply || !reply.result || !Array.isArray(reply.servers))
				throw new Error(reply && reply.error || _('无法获取服务器列表'));

			const servers = reply.servers.filter((server) =>
				server && /^[1-9][0-9]*$/.test(String(server.id))
			);
			if (!servers.length)
				throw new Error(_('无可用服务器'));

			return servers;
		}).catch((err) => {
			this.serverList = null;
			throw err;
		});
	}

	return this.serverList;
}

function setOptionValue(section_id, value) {
	const widget = this.getUIElement(section_id);
	if (!widget)
		return false;

	widget.setValue(value);
	const input = widget.node.querySelector('input');
	if (input)
		input.dispatchEvent(new Event('change', { bubbles: true }));

	return !!input;
}

function chooseServer(section_id) {
	return getServerList.call(this).then((servers) => {
		const rows = servers.slice(0, 30).map((server) => {
			const id = String(server.id);
			const provider = server.sponsor || _('未知提供商');
			const location = [server.name, server.country].filter(Boolean).join(', ');

			return E('tr', {}, [
				E('td', {}, [provider]),
				E('td', {}, [location || '—']),
				E('td', {}, [id]),
				E('td', {}, [E('button', {
					'class': 'btn cbi-button cbi-button-action',
					'click': ui.createHandlerFn(this, (section_id, id) => {
						if (setOptionValue.call(this, section_id, id))
							ui.hideModal();
					}, section_id, id)
				}, [_('选择')])])
			]);
		});

		if (!rows.length)
			throw new Error(_('无可用服务器'));

		ui.showModal(_('选择测速服务器'), [
			E('p', {}, [_('显示 Ookla 返回的前 30 个服务器。')]),
			E('div', { 'style': 'max-height: 60vh; overflow:auto' }, [
				E('table', { 'class': 'table' }, [
					E('thead', {}, [E('tr', {}, [
						E('th', {}, [_('提供商')]),
						E('th', {}, [_('位置')]),
						E('th', {}, [_('ID')]),
						E('th', {}, [''])
					])]),
					E('tbody', {}, rows)
				])
			]),
			E('div', { 'class': 'right' }, [E('button', {
				'class': 'btn',
				'click': function() { ui.hideModal(); }
			}, [_('关闭')])])
		]);
	}).catch((err) => {
		ui.addNotification(null, E('p', _('无法加载服务器：%s').format(err.message || err)), 'error');
	});
}

return view.extend({
//	handleSaveApply: null,
//	handleSave: null,
//	handleReset: null,

	load() {
	return Promise.all([
		callOoklaVerify(),
		L.resolveDefault(fs.read(ResultFile), null),
		L.resolveDefault(fs.stat(ResultFile), {}),
		uci.load('netspeedtest'),
		uci.load('network'),
		callSystemArch()
	]);
	},

	render(data) {
		const has_ookla = data[0].result;
		const result_content = data[1] ? data[1].trim().split("\n") : [];
		const result_mtime = data[2] ? data[2].mtime * 1000 : 0;
		const preferred_server_id = uci.get(data[3], 'config', 'preferred_server_id') || '';
		const sysarch = (data[5] && data[5].arch) ? String(data[5].arch) : '';

		let m, s, o;

		m = new form.Map('netspeedtest', _('Ookla 测速'));

		s = m.section(form.TypedSection, '_result');
		s.anonymous = true;
		s.render = function(section_id) {
			const El = E('div', { 'id': 'speedtest_result' }, []);
			const Testing = E('span', { 'class': 'spinning', 'style': 'color:yellow;font-weight:bold' }, [
				_('测试进行中...')
			]);
			const TestS = function(content) {
				return E('div', { 'style': 'max-width:500px' }, [
					E('a', { 'href': content, 'target': '_blank' }, [
						E('img', { 'src': content + '.png', 'style': 'max-width:100%;max-height:100%;	vertical-align:middle' }, [])
					])
				])
			}
			const NoSer = E('span', { 'style': 'color:red;font-weight:bold' }, [ _('无可用服务器。') ]);
			const TestF = E('span', { 'style': 'color:red;font-weight:bold' }, [ _('测试失败.') ]);
			const TestN = E('span', { 'style': 'color:red;font-weight:bold;display:none' }, [ _('无结果.') ]);

			poll.add(function() {
				return L.resolveDefault(fs.read(ResultFile), null).then((res) => {
					const result_content = res ? res.trim().split("\n") : [];
					const result_stat = document.querySelector('#speedtest_result');

					if (result_content.length) {
						if (result_content[0] == 'Testing')
							dom.content(result_stat, [ Testing ]);
						else if (result_content[0].match(/https?:\S+/))
							dom.content(result_stat, [ TestS(result_content[0]) ]);
						else if (result_content[0] == 'No available servers')
							dom.content(result_stat, [ NoSer ]);
						else if (result_content[0] == 'Test failed')
							dom.content(result_stat, [ TestF ]);
					} else
						dom.content(result_stat, [ TestN ]);
				});
			});

			if (result_content.length) {
				if (result_content[0] == 'Testing')
					El.appendChild(Testing);
				else if (result_content[0].match(/https?:\S+/))
					El.appendChild(TestS(result_content[0]));
				else if (result_content[0] == 'No available servers')
					El.appendChild(NoSer);
				else if (result_content[0] == 'Test failed')
					El.appendChild(TestF);
			} else
				El.appendChild(TestN);

			return El;
		}

		s = m.section(form.NamedSection, 'config', 'netspeedtest');
		s.anonymous = true;

		o = s.option(form.ListValue, '_server_mode', _('服务器选择'));
		o.default = /^[1-9][0-9]*$/.test(preferred_server_id) ? 'preferred' : 'auto';
		o.value('auto', _('自动（Ookla）'));
		o.value('manual', _('手动指定服务器 ID'));
		o.value('preferred', _('使用首选服务器'));
		o.onchange = function(ev, section_id, value) {
			this.default = value;
		}
		o.write = function() {};

		o = s.option(form.Value, '_server_id', _('服务器 ID'));
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			const node = form.Value.prototype.renderWidget.apply(this, arguments);

			if (!this.password)
				node.classList.add('control-group');

			(node.querySelector('.control-group') || node).appendChild(E('button', {
				class: 'cbi-button cbi-button-add',
				title: _('选择服务器'),
				click: ui.createHandlerFn(this, chooseServer, section_id)
			}, [ _('选择服务器') ]));

			return node;
		}
		o.datatype = 'uinteger';
		o.placeholder = _('有效的正整数服务器 ID');
		o.validate = function(section_id, value) {
			return value === '' || /^[1-9][0-9]*$/.test(value) || _('请输入或选择有效的正整数服务器 ID。');
		}
		o.write = function() {};
		o.depends('_server_mode', 'manual');

		o = s.option(form.Value, 'preferred_server_id', _('首选服务器 ID'),
			_('该 ID 会保存到 UCI，作为后续测速的默认服务器。'));
		o.datatype = 'uinteger';
		o.placeholder = _('输入服务器 ID');
		o.validate = function(section_id, value) {
			return value === '' || /^[1-9][0-9]*$/.test(value) || _('有效的正整数服务器 ID');
		}
		o.depends('_server_mode', 'preferred');

		o = s.option(form.ListValue, 'iface', _('测速出口'));
		o.value('', _('自动（默认路由）'));
		uci.sections('network', 'interface').forEach(function(sec) {
			if (sec['.name'] !== 'loopback' && /^[A-Za-z0-9_]+$/.test(sec['.name']) &&
				!['dhcpv6', '6in4', '6to4', '6rd'].includes(sec.proto))
				o.value(sec['.name'], sec['.name']);
		});
		o.default = '';
		o.rmempty = false;
		o.description = _('选择上网接口。选「自动」时使用系统默认路由。');

		o = s.option(form.Button, '_start', _('启动测试'));
		o.inputtitle = _('启动测试');
		o.inputstyle = 'apply';
		if (result_content.length && result_content[0] == 'Testing' && (Date.now() - result_mtime) < TestTimeout)
			o.readonly = true;
		o.onclick = function(ev, section_id) {
			const mode = this.section.getOption('_server_mode').formvalue(section_id);

			let serverId = '';

			switch (mode) {
			case 'manual':
				serverId = this.section.getOption('_server_id').formvalue(section_id);
				break;
			case 'preferred':
				serverId = this.section.getOption('preferred_server_id').formvalue(section_id);
				break;
			}

			if (mode !== 'auto' && !/^[1-9][0-9]*$/.test(serverId || '')) {
				ui.addNotification(null, E('p', _('请先选择或输入有效的服务器 ID。')), 'error');
				return Promise.resolve();
			}

			//L.env.rpctimeout = 180; // 3 minutes
			window.setTimeout(function() {
				window.location = window.location.href.split('#')[0];
			}, L.env.apply_display * 500);

			const ifaceOpt = this.section.getOption('iface');
			const iface = ifaceOpt ? (ifaceOpt.formvalue(section_id) || '') : '';

			return callSpeedtest(serverId, iface).then((res) => {
				if (!res.result)
					ui.addNotification(null, E('p', _('测试失败：%s').format(res.error)), 'error');
			});
		};

		o = s.option(form.DummyValue, '_ookla_status', _('Ookla® SpeedTest-CLI 状态'));
		o.rawhtml = true;
		o.cfgvalue = function() {
			return E('span', {
				id: 'ookla_status',
				style: `color:${has_ookla ? 'green' : 'red'};font-weight:bold`
			}, [ has_ookla ? _('已安装') : _('未安装') ]);
		};
		poll.add(function() {
			return callOoklaVerify().then((res) => {
				const has_ookla = res.result;
				const ookla_stat = document.querySelector('#ookla_status');

				if (ookla_stat) {
					ookla_stat.style.color = has_ookla ? 'green' : 'red';
					dom.content(ookla_stat, [ has_ookla ? _('已安装') : _('未安装') ]);
				}
			});
		})

		o = s.option(form.Flag, 'proxy_enabled', _('为下载器和测试启用代理'));
		o.rmempty = false;

		o = s.option(form.ListValue, 'proxy_protocol', _('代理协议'));
		o.value('http', 'HTTP');
		o.value('https', 'HTTPS');
		o.value('socks5', 'SOCKS5');
		o.value('socks5h', 'SOCKS5H');
		o.default = 'socks5';
		o.rmempty = false;
		o.retain = true;
		o.depends('proxy_enabled', '1');

		o = s.option(form.Value, 'proxy_server', _('代理服务器'));
		o.placeholder = '[username[:password]@]address:port';
		o.rmempty = false;
		o.retain = true;
		o.depends('proxy_enabled', '1');


		const pkgArch = (data[5] && data[5].package_arch) || '';
		const detectedArch = detectOoklaArch(pkgArch, sysarch);

		o = s.option(form.ListValue, '_arch', _('系统架构'));
		if (!detectedArch) o.value('', _('请手动选择兼容架构'));
		o.value('i386');
		o.value('x86_64');
		o.value('armel');
		o.value('armhf');
		o.value('aarch64');
		o.default = detectedArch;
		o.description = _('系统架构 %s').format(pkgArch || sysarch || 'unknown') +
			(!detectedArch ? _('。无法确认兼容的 Ookla 客户端，请核对架构和浮点 ABI 后再选。网页测速和 iperf3 仍可使用。') : '') + (detectedArch === 'aarch64' ? _('。ARM64 按需下载 Ookla 1.2.0.84（2.42 MiB），安装前校验 SHA256。') : '');
		o.write = function() {};

		o = s.option(form.Button, '_download', _('下载 Ookla® SpeedTest-CLI'));
		o.inputtitle = _('下载');
		o.inputstyle = 'apply';
		o.onclick = function(ev, section_id) {
			const arch = this.section.getOption('_arch').formvalue(section_id);
			if (!arch) {
				ui.addNotification(null, E('p', _('请先选择兼容的 Ookla 架构。')), 'warning');
				return Promise.resolve();
			}
			return callDownloadOokla(arch).then((res) => {
					if (res.result === true)
						ui.addNotification(null, E('p', _('下载成功')));
					else
						ui.addNotification(null, E('p', _('下载失败：%s').format(res.error)), 'error');
				});
		}

		return m.render();
	}
});
