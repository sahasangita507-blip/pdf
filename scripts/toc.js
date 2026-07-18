class TableOfContentsGenerator {
  generate(pages) {
    const tocData = [];
    let currentPageNum = 1;

    pages.forEach(page => {
      // auto-detect chapters/sections based on classes or type
      if (page.type === 'chapter' || (page.element && page.element.querySelector('.chapter-title'))) {
         const titleEl = page.element ? page.element.querySelector('.chapter-title') : null;
         const title = titleEl ? titleEl.textContent : (page.title || `Chapter ${tocData.length + 1}`);
         tocData.push({
           title: title,
           pageNumber: currentPageNum,
           level: 1,
           id: page.id
         });
      } else if (page.type === 'section' || (page.element && page.element.querySelector('.section-title'))) {
         const titleEl = page.element ? page.element.querySelector('.section-title') : null;
         const title = titleEl ? titleEl.textContent : (page.title || `Section`);
         tocData.push({
           title: title,
           pageNumber: currentPageNum,
           level: 2,
           id: page.id
         });
      }
      currentPageNum++;
    });

    return tocData;
  }

  renderTocPage(tocData, branding) {
    let html = `<div class="toc-container" style="color: ${branding.primaryColor || '#000'}">`;
    html += `<h2 class="toc-title">Table of Contents</h2>`;
    html += `<ul class="toc-list">`;
    
    tocData.forEach(item => {
      const indentClass = item.level === 2 ? 'toc-subchapter' : 'toc-chapter';
      html += `
        <li class="toc-item ${indentClass}">
          <a href="#page-${item.pageNumber}" class="toc-link" data-target-id="${item.id}">
            <span class="toc-item-title">${item.title}</span>
            <span class="toc-dots"></span>
            <span class="toc-page-number">${item.pageNumber}</span>
          </a>
        </li>
      `;
    });
    
    html += `</ul></div>`;
    return html;
  }

  updatePageNumbers(tocData, pages) {
     let currentPageNum = 1;
     pages.forEach(page => {
       const tocItem = tocData.find(item => item.id === page.id);
       if (tocItem) {
         tocItem.pageNumber = currentPageNum;
       }
       currentPageNum++;
     });
     return tocData;
  }

  generateTocHtml(tocData, branding, company) {
    const style = `
      <style>
        .toc-container { font-family: ${branding.fontFamily || 'inherit'}; padding: 2rem; }
        .toc-title { text-align: center; color: ${branding.primaryColor || 'inherit'}; margin-bottom: 2rem; }
        .toc-list { list-style: none; padding: 0; margin: 0; }
        .toc-item { display: flex; margin-bottom: 1rem; align-items: baseline; }
        .toc-subchapter { margin-left: 2rem; font-size: 0.9em; }
        .toc-link { display: flex; width: 100%; text-decoration: none; color: inherit; }
        .toc-dots { flex-grow: 1; border-bottom: 1px dotted ${branding.secondaryColor || '#ccc'}; margin: 0 10px; position: relative; top: -4px; }
      </style>
    `;
    return style + this.renderTocPage(tocData, branding);
  }
}

if (typeof module !== 'undefined') {
  module.exports = { TableOfContentsGenerator };
}
