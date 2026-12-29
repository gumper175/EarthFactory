// Builds a removable Web Clip configuration profile. The only payload is com.apple.webClip.managed.
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const uuid = () => { if (crypto.randomUUID) return crypto.randomUUID().toUpperCase(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`.toUpperCase(); };
const b64 = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/.{1,68}/g, '$&\n\t\t\t').trim(); };
export function makeProfile({ name, url, icon }) {
  if (new URL(url).protocol !== 'https:') throw new Error('The address must use https'); const A = uuid(), B = uuid(), id = 'earthfactorys.webclip.' + A.toLowerCase();
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>PayloadContent</key>
	<array>
		<dict>
			<key>FullScreen</key>
			<true/>
			<key>Icon</key>
			<data>
			${b64(icon)}
			</data>
			<key>IsRemovable</key>
			<true/>
			<key>Label</key>
			<string>${esc(name)}</string>
			<key>PayloadDescription</key>
			<string>Adds a Home Screen icon that opens the game.</string>
			<key>PayloadDisplayName</key>
			<string>${esc(name)} Web Clip</string>
			<key>PayloadIdentifier</key>
			<string>${id}.clip</string>
			<key>PayloadType</key>
			<string>com.apple.webClip.managed</string>
			<key>PayloadUUID</key>
			<string>${B}</string>
			<key>PayloadVersion</key>
			<integer>1</integer>
			<key>Precomposed</key>
			<true/>
			<key>URL</key>
			<string>${esc(url)}</string>
		</dict>
	</array>
	<key>PayloadDescription</key>
	<string>Adds one Home Screen icon for ${esc(name)}. It contains no certificates, device management or restrictions and can be removed at any time.</string>
	<key>PayloadDisplayName</key>
	<string>${esc(name)}</string>
	<key>PayloadIdentifier</key>
	<string>${id}</string>
	<key>PayloadRemovalDisallowed</key>
	<false/>
	<key>PayloadType</key>
	<string>Configuration</string>
	<key>PayloadUUID</key>
	<string>${A}</string>
	<key>PayloadVersion</key>
	<integer>1</integer>
</dict>
</plist>
`;
}
