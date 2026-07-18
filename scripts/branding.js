class BrandingSystem {
  constructor(store) {
    this.store = store;
  }

  applyBrandingToPage(pageEl, branding, company) {
    if (!branding || !company) return;
    this.applyColorScheme(pageEl, branding.primaryColor, branding.secondaryColor);
    
    // Render header/footer with logos, names, page numbers
    const pageNum = pageEl.dataset.pageNumber || '';
    const totalPages = pageEl.dataset.totalPages || '';
    const project = this.store ? this.store.getProject() : null;

    if (branding.headerEnabled) {
      this.renderHeader(pageEl, branding, project, pageNum);
    }
    if (branding.footerEnabled) {
      this.renderFooter(pageEl, branding, project, pageNum, totalPages);
    }
  }

  applyBrandingToAllPages(branding, company) {
    if (this.store) {
      this.updateGlobalFont(branding.fontFamily);
      const root = document.documentElement;
      const cssVars = this.getCssVariablesForBranding(branding, company);
      Object.entries(cssVars).forEach(([key, value]) => {
        root.style.setProperty(key, value);
      });
    }
    const pages = document.querySelectorAll('.page-container');
    pages.forEach(page => this.applyBrandingToPage(page, branding, company));
  }

  renderHeader(pageEl, branding, project, pageNum) {
    let headerEl = pageEl.querySelector('.page-header');
    if (!headerEl) {
      headerEl = document.createElement('div');
      headerEl.className = 'page-header';
      pageEl.insertBefore(headerEl, pageEl.firstChild);
    }
    headerEl.innerHTML = '';
    
    if (branding.headerLogo && branding.logoPosition === 'header') {
      this.renderLogo(headerEl, branding.headerLogo, branding.logoPosition);
    }

    if (branding.showHeaderChapter && project && project.currentChapter) {
      const chapterEl = document.createElement('div');
      chapterEl.className = 'header-chapter-title';
      chapterEl.textContent = project.currentChapter.title;
      headerEl.appendChild(chapterEl);
    }
    
    if (branding.pageNumberPosition === 'header') {
      const pageNumEl = document.createElement('div');
      pageNumEl.className = 'header-page-number';
      pageNumEl.textContent = pageNum;
      headerEl.appendChild(pageNumEl);
    }
  }

  renderFooter(pageEl, branding, project, pageNum, totalPages) {
    let footerEl = pageEl.querySelector('.page-footer');
    if (!footerEl) {
      footerEl = document.createElement('div');
      footerEl.className = 'page-footer';
      pageEl.appendChild(footerEl);
    }
    footerEl.innerHTML = '';
    
    if (branding.footerLogo && branding.logoPosition === 'footer') {
      this.renderLogo(footerEl, branding.footerLogo, branding.logoPosition);
    }
    
    if (branding.showCompanyName && project && project.company) {
       const companyNameEl = document.createElement('div');
       companyNameEl.className = 'footer-company-name';
       companyNameEl.textContent = project.company.name;
       footerEl.appendChild(companyNameEl);
    }

    if (branding.showWebsite && project && project.company && project.company.website) {
       const websiteEl = document.createElement('a');
       websiteEl.className = 'footer-website';
       websiteEl.href = project.company.website;
       websiteEl.textContent = project.company.website;
       footerEl.appendChild(websiteEl);
    }

    if (branding.pageNumberPosition === 'footer') {
      const pageNumEl = document.createElement('div');
      pageNumEl.className = 'footer-page-number';
      pageNumEl.textContent = branding.pageNumberFormat ? branding.pageNumberFormat.replace('{page}', pageNum).replace('{total}', totalPages) : pageNum;
      footerEl.appendChild(pageNumEl);
    }
  }

  renderLogo(containerEl, logoBase64, position) {
    const img = document.createElement('img');
    img.src = logoBase64;
    img.className = `brand-logo position-${position}`;
    img.alt = 'Company Logo';
    containerEl.appendChild(img);
  }

  applyColorScheme(doc, primaryColor, secondaryColor) {
    if (primaryColor) {
      doc.style.setProperty('--brand-primary', primaryColor);
    }
    if (secondaryColor) {
      doc.style.setProperty('--brand-secondary', secondaryColor);
    }
  }

  updateGlobalFont(fontFamily) {
    if (fontFamily) {
      document.body.style.fontFamily = fontFamily;
    }
  }

  getCssVariablesForBranding(branding, company) {
    return {
      '--brand-primary': branding.primaryColor || '#000000',
      '--brand-secondary': branding.secondaryColor || '#666666',
      '--brand-font': branding.fontFamily || 'Arial, sans-serif'
    };
  }
}

if (typeof module !== 'undefined') {
  module.exports = { BrandingSystem };
}
