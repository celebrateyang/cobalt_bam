import { promises as fs } from 'node:fs';
import path from 'node:path';

const dist = path.join(process.cwd(), 'dist');
const manifestPath = path.join(dist, 'manifest.json');
const issues = [];

const exists = async (relativePath) => {
    try {
        await fs.access(path.join(dist, relativePath));
        return true;
    } catch {
        return false;
    }
};

const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

if (manifest.manifest_version !== 3) issues.push('manifest_version must be 3');
if (!manifest.name) issues.push('name is required');
if (!manifest.version) issues.push('version is required');
if (!manifest.action?.default_popup) issues.push('action.default_popup is required');
if (!manifest.background?.service_worker) issues.push('background.service_worker is required');

// Store name and short description live in _locales; the limits are Chrome's.
const localizedFields = { name: ['extensionName', 75], description: ['extensionDescription', 132] };
for (const [field, [key]] of Object.entries(localizedFields)) {
    if (manifest[field] !== `__MSG_${key}__`) issues.push(`${field} must be __MSG_${key}__`);
}

const locales = await fs.readdir(path.join(dist, '_locales')).catch(() => []);
if (!locales.includes(manifest.default_locale)) {
    issues.push(`missing _locales for default_locale: ${manifest.default_locale}`);
}

const storeText = [JSON.stringify(manifest)];
for (const locale of locales) {
    const messages = JSON.parse(
        await fs.readFile(path.join(dist, '_locales', locale, 'messages.json'), 'utf8'),
    );
    for (const [key, limit] of Object.values(localizedFields)) {
        const message = messages[key]?.message;
        if (!message) issues.push(`${locale}: ${key} is required`);
        else if (message.length > limit) issues.push(`${locale}: ${key} exceeds ${limit} characters`);
        storeText.push(message || '');
    }
}
if (storeText.join('\n').toLowerCase().includes('youtube downloader')) {
    issues.push('manifest must not advertise YouTube downloading');
}

const requiredFiles = [
    manifest.action.default_popup,
    manifest.background.service_worker,
    'assets/content.js',
    'download/index.html',
    'assets/download.js',
    ...(manifest.content_scripts || []).flatMap((script) => script.js || []),
    ...Object.values(manifest.icons || {}),
];

if (manifest.host_permissions?.includes('<all_urls>')) {
    issues.push('avoid broad <all_urls> host_permissions for the MVP');
}

if (!manifest.permissions?.includes('scripting')) {
    issues.push('scripting permission is required for activeTab injection');
}

for (const file of requiredFiles) {
    if (!(await exists(file))) issues.push(`missing packaged file: ${file}`);
}

if (issues.length) {
    console.error(`Extension validation failed: ${issues.length} issue(s)`);
    for (const issue of issues) console.error(`- ${issue}`);
    process.exitCode = 1;
} else {
    console.log('Extension manifest validation passed');
}
