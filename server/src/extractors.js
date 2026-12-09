import * as cheerio from 'cheerio';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function validateHttpUrl(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('请输入有效的 http:// 或 https:// 网址');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('仅支持 http 或 https 协议');
  }
  return parsed;
}

function cleanWhitespace(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractWebpage(rawUrl) {
  const parsed = validateHttpUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`目标网页返回 HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    const html = await response.text();

    if (!contentType.includes('html') && !html.trim().startsWith('<')) {
      return {
        url: response.url || parsed.toString(),
        title: parsed.hostname,
        description: '',
        content: html.slice(0, 60000),
        wordCount: html.length,
        fetchedAt: new Date().toISOString(),
      };
    }

    const $ = cheerio.load(html);
    const title =
      $('meta[property="og:title"]').attr('content') ||
      $('title').first().text().trim() ||
      $('h1').first().text().trim() ||
      parsed.hostname;

    const description =
      $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') ||
      '';

    // Strip non-content elements
    $(
      'script, style, noscript, svg, canvas, iframe, nav, footer, aside, form, button, [role="navigation"], [aria-hidden="true"]'
    ).remove();

    const container =
      $('article').first().length > 0
        ? $('article').first()
        : $('main').first().length > 0
          ? $('main').first()
          : $('[role="main"]').first().length > 0
            ? $('[role="main"]').first()
            : $('body');

    const blocks = [];
    container.find('h1, h2, h3, h4, p, li, blockquote, pre').each((_, el) => {
      const tag = el.tagName?.toLowerCase() || '';
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2) return;
      if (tag === 'h1') blocks.push(`# ${text}`);
      else if (tag === 'h2') blocks.push(`## ${text}`);
      else if (tag === 'h3' || tag === 'h4') blocks.push(`### ${text}`);
      else if (tag === 'li') blocks.push(`- ${text}`);
      else if (tag === 'blockquote') blocks.push(`> ${text}`);
      else if (tag === 'pre') blocks.push(`\`\`\`\n${$(el).text().trim()}\n\`\`\``);
      else blocks.push(text);
    });

    let extracted = cleanWhitespace(blocks.join('\n\n'));
    if (extracted.length < 80) {
      extracted = cleanWhitespace(container.text());
    }
    if (extracted.length > 60000) {
      extracted = `${extracted.slice(0, 60000)}\n\n[内容过长，已截断至前 60,000 字符]`;
    }

    return {
      url: response.url || parsed.toString(),
      title: title.trim(),
      description: description.trim(),
      content: extracted,
      wordCount: extracted.length,
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function parseYouTubeId(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').split('/')[0];
    }
    if (u.searchParams.get('v')) {
      return u.searchParams.get('v');
    }
    const shortsMatch = u.pathname.match(/\/(?:shorts|embed|live)\/([^/?#]+)/);
    if (shortsMatch) return shortsMatch[1];
  } catch {
    // Allow bare 11-char ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(rawUrl.trim())) return rawUrl.trim();
  }
  return null;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function formatSeconds(sec) {
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export async function extractYouTube(rawUrl) {
  const videoId = parseYouTubeId(rawUrl);
  if (!videoId) {
    throw new Error('无法识别 YouTube 视频链接，请检查 URL 格式');
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  let title = `YouTube Video (${videoId})`;
  let author = '';
  let transcriptText = '';
  let transcriptAvailable = false;
  let note = '';

  // 1. Try oEmbed for title & channel name
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (oembedRes.ok) {
      const data = await oembedRes.json();
      if (data.title) title = data.title;
      if (data.author_name) author = data.author_name;
    }
  } catch {
    // ignore oEmbed failure
  }

  // 2. Attempt to extract captionTracks from watch page HTML
  try {
    const pageRes = await fetch(canonicalUrl, {
      signal: AbortSignal.timeout(12000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });

    if (pageRes.ok) {
      const html = await pageRes.text();
      const captionsMatch = html.match(/"captionTracks":(\[.*?\])/);
      if (captionsMatch) {
        const tracks = JSON.parse(captionsMatch[1]);
        if (Array.isArray(tracks) && tracks.length > 0) {
          const preferred =
            tracks.find((t) => t.languageCode?.startsWith('zh')) ||
            tracks.find((t) => t.languageCode?.startsWith('en')) ||
            tracks[0];
          if (preferred?.baseUrl) {
            const capRes = await fetch(preferred.baseUrl, { signal: AbortSignal.timeout(10000) });
            if (capRes.ok) {
              const xml = await capRes.text();
              const $ = cheerio.load(xml, { xmlMode: true });
              const lines = [];
              $('text').each((_, el) => {
                const start = $(el).attr('start');
                const txt = decodeHtmlEntities($(el).text()).replace(/\s+/g, ' ').trim();
                if (txt) lines.push(`[${formatSeconds(start)}] ${txt}`);
              });
              if (lines.length > 0) {
                transcriptText = lines.join('\n');
                transcriptAvailable = true;
              }
            }
          }
        }
      }

      if (!transcriptAvailable) {
        const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
        if (descMatch) {
          const desc = JSON.parse(`"${descMatch[1]}"`);
          if (desc) {
            transcriptText = `【视频简介】\n${desc}`;
            note = '该视频未提供公开字幕或当前网络环境受限，已提取视频简介；您也可以手动粘贴完整字幕。';
          }
        }
      }
    }
  } catch {
    note = '当前环境无法直接拉取 YouTube 字幕，已保存视频链接与封面，您可手动补充视频要点或字幕。';
  }

  if (!transcriptText) {
    transcriptText = `视频链接：${canonicalUrl}\n${author ? `频道：${author}\n` : ''}\n（${note || '暂无自动提取字幕，可在此编辑补充视频笔记或粘贴字幕文本'}）`;
  }

  return {
    videoId,
    url: canonicalUrl,
    title,
    author,
    thumbnailUrl,
    transcriptAvailable,
    note,
    content: transcriptText,
    fetchedAt: new Date().toISOString(),
  };
}

export async function extractPdf(buffer, filename) {
  // Import internal implementation directly to bypass pdf-parse index.js self-test quirk
  const pdfParse = require('pdf-parse/lib/pdf-parse.js');
  const data = await pdfParse(buffer);
  const text = cleanWhitespace(data.text || '');
  return {
    filename,
    title: data.info?.Title || filename.replace(/\.pdf$/i, ''),
    pages: data.numpages || 1,
    content: text.slice(0, 80000),
    truncated: text.length > 80000,
    charCount: text.length,
    extractedAt: new Date().toISOString(),
  };
}
