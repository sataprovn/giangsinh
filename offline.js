const packaged = Boolean(window.localPictures);

function picture(name) {
  const path = 'assets/' + name + '.webp';
  return window.localPictures?.[path] || path;
}

// Inline every resource from the same deployment, so the download can run under file://.
async function downloadGame(button) {
  button.disabled = true;
  const label = button.innerHTML;
  button.textContent = 'Đang đóng gói…';
  try {
    async function read(path) {
      const response = await fetch(path);
      if (!response.ok) throw new Error(path);
      return response;
    }
    async function fileData(path) {
      const blob = await (await read(path)).blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => resolve([path, reader.result]);
        reader.readAsDataURL(blob);
      });
    }
    const source = await (await read('index.html')).text();
    const page = new DOMParser().parseFromString(source, 'text/html');
    const resources = page.querySelectorAll('script[src],link[rel="stylesheet"]');
    const images = Object.keys(places).concat('walk','couple','date').map(picture);
    const files = [...images];
    const styles = await (await read('style.css')).text();
    for (const match of styles.matchAll(/url\((assets\/[^)]+)\)/g)) files.push(match[1]);
    const data = Object.fromEntries(await Promise.all([...new Set(files)].map(fileData)));
    const config = page.createElement('script');
    const pictures = Object.fromEntries(images.map(key => [key,data[key]]));
    config.textContent = 'window.localPictures=' + JSON.stringify(pictures);
    page.head.append(config);
    for (const node of resources) {
      const isCSS = node.tagName === 'LINK';
      const path = node.getAttribute(isCSS ? 'href' : 'src');
      const inline = page.createElement(isCSS ? 'style' : 'script');
      const code = path === 'style.css' ? styles : await (await read(path)).text();
      inline.textContent = isCSS ? code.replace(/url\((assets\/[^)]+)\)/g, (_, key) => 'url(' + data[key] + ')') : code;
      node.replaceWith(inline);
    }
    for (const font of ['body','title','icons']) {
      const license = await (await read('assets/fonts/' + font + '-license.txt')).text();
      page.body.append(page.createComment(license));
    }
    const html = '<!doctype html>\n' + page.documentElement.outerHTML;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
    link.download = 'Giang-sinh-An-Binh.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    button.textContent = 'Mở tệp HTML đã tải để chơi offline';
  } catch (error) {
    button.innerHTML = label;
    button.disabled = false;
    button.querySelector('small').textContent = 'Thử lại khi có mạng';
    console.error(error);
  }
}
