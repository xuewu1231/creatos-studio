import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FolderDown, Loader2, Terminal, X } from 'lucide-react';

interface ExportProjectModalProps {
  open: boolean;
  onClose: () => void;
  notify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

export const ExportProjectModal: React.FC<ExportProjectModalProps> = ({
  open,
  onClose,
  notify,
}) => {
  const [targetDir, setTargetDir] = useState('/Users/ericbie/Documents/creatos-studio');
  const [script, setScript] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadScript = async (dir: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/project/install-script?dir=${encodeURIComponent(dir)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成失败');
      setScript(data.script || '');
    } catch (err) {
      notify(err instanceof Error ? err.message : '加载脚本失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void loadScript(targetDir);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const copyScript = async () => {
    if (!script) return;
    try {
      await navigator.clipboard.writeText(script);
    } catch {
      const ta = document.getElementById('export-script-box') as HTMLTextAreaElement | null;
      if (ta) {
        ta.focus();
        ta.select();
        document.execCommand('copy');
      }
    }
    setCopied(true);
    notify('已复制一键还原命令！打开 Mac 终端粘贴回车即可', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="modal-export-project"
        className="modal-card compact"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div>
            <h2>导出项目源码到本地 Mac & GitHub</h2>
            <p>支持直接下载压缩包，或复制一键终端命令直接还原到指定文件夹</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body compare-body">
          {/* Option 1: Direct HTTP zip download */}
          <div className="demo-toggle-box" style={{ alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>方式 1：直接下载完整源码压缩包</div>
              <div className="form-hint" style={{ marginTop: 2 }}>
                下载 <code>creatos-studio.zip</code> 后解压到你的本地目录即可运行
              </div>
            </div>
            <a
              href="/api/project/zip"
              download="creatos-studio.zip"
              className="btn btn-primary"
              style={{ textDecoration: 'none' }}
            >
              <Download size={14} />
              <span>下载 ZIP</span>
            </a>
          </div>

          {/* Option 2: Self-extracting terminal command */}
          <div className="form-group">
            <label className="form-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Terminal size={13} />
                方式 2：Mac 终端一键还原命令（如果预览窗口限制文件下载，推荐用这个）
              </span>
            </label>

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="field-input"
                value={targetDir}
                onChange={(e) => setTargetDir(e.target.value)}
                placeholder="/Users/ericbie/Documents/creatos-studio"
              />
              <button
                type="button"
                className="btn btn-sm"
                style={{ height: 30 }}
                disabled={loading}
                onClick={() => void loadScript(targetDir)}
              >
                更新路径
              </button>
            </div>

            <textarea
              id="export-script-box"
              className="node-textarea"
              readOnly
              style={{
                minHeight: 110,
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                whiteSpace: 'pre',
              }}
              value={loading ? '正在生成一键还原命令...' : script}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="form-hint">
                还原完成后执行 <code>npm run install:all &amp;&amp; npm run dev</code> 即可在本地启动
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={loading || !script}
                onClick={() => void copyScript()}
              >
                {loading ? (
                  <Loader2 size={12} className="spin" />
                ) : copied ? (
                  <Check size={12} />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copied ? '已复制命令' : '一键复制还原命令'}</span>
              </button>
            </div>
          </div>

          <div className="form-hint" style={{ lineHeight: 1.65 }}>
            <strong>同步到 GitHub：</strong>在 GitHub 打开 <code>https://github.com/new</code> 新建空仓库{' '}
            <code>creatos-studio</code>，然后在该目录运行：
            <br />
            <code>
              git init -b main &amp;&amp; git add -A &amp;&amp; git commit -m &quot;init&quot; &amp;&amp;
              git remote add origin https://github.com/xuewu1231/creatos-studio.git &amp;&amp; git push -u
              origin main
            </code>
          </div>
        </div>

        <div className="modal-footer">
          <span className="form-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <FolderDown size={13} />
            不含敏感密钥与 node_modules，安全可推送
          </span>
          <button type="button" className="btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
