class PdfExporter {
  constructor() {
    this.pdf = null;
  }

  async exportProject(project, pages) {
    try {
       const errors = this.runPreExportChecks(project, pages);
       if (errors.length > 0) {
         console.warn("Pre-export checks found issues:", errors);
       }
       
       const { jsPDF } = window.jspdf;
       this.pdf = new jsPDF('p', 'pt', [595, 842]); // A4 size in points
       
       let pageIndex = 1;
       for (const page of pages) {
         if (pageIndex > 1) {
           this.pdf.addPage();
         }
         
         const canvas = await this.renderPageToCanvas(page.element || page);
         await this.addPageToPdf(this.pdf, canvas, pageIndex);
         this.addHyperlinks(this.pdf, project, pageIndex);
         pageIndex++;
       }
       
       this.addBookmarks(this.pdf, project);
       
       const fileName = this.generateFileName(project);
       this.pdf.save(fileName);
       return true;
    } catch (err) {
       console.error("Failed to export PDF:", err);
       throw err;
    }
  }

  async renderPageToCanvas(pageEl) {
    return await window.html2canvas(pageEl, {
      scale: 2,
      useCORS: true,
      logging: false
    });
  }

  async addPageToPdf(pdf, canvas, pageIndex) {
    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    // Fit canvas to A4 aspect ratio
    const imgProps = pdf.getImageProperties(imgData);
    const ratio = Math.min(pdfWidth / imgProps.width, pdfHeight / imgProps.height);
    
    pdf.addImage(imgData, 'JPEG', 0, 0, imgProps.width * ratio, imgProps.height * ratio);
  }

  addHyperlinks(pdf, project, pageIndex) {
    // Add clickable links (stub implementation)
    // pdf.setLink(pdf.addLink(0, 0, 100, 100), { pageNumber: 1 });
  }

  addBookmarks(pdf, project) {
    // Add PDF bookmarks/outline
  }

  runPreExportChecks(project, pages) {
    const issues = [];
    if (!project || !project.title) issues.push("Missing title");
    if (!project || !project.company || !project.company.logo) issues.push("Missing company logo");
    
    pages.forEach((page, idx) => {
      const el = page.element || page;
      if (!el) {
         issues.push(`Empty page element at index ${idx}`);
         return;
      }
      
      const imgs = el.querySelectorAll('img');
      imgs.forEach(img => {
         if (!img.src || img.naturalWidth === 0) {
            issues.push(`Missing or broken image on page ${idx + 1}`);
         }
      });
      
      if (el.scrollHeight > el.clientHeight) {
         issues.push(`Overflowing text on page ${idx + 1}`);
      }
    });
    return issues;
  }

  generateFileName(project) {
    const title = project && project.title ? project.title : 'Untitled';
    const safeTitle = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    return `${safeTitle}-ebook.pdf`;
  }

  async exportWithProgress(project, pages, onProgress) {
    try {
       const errors = this.runPreExportChecks(project, pages);
       if (errors.length > 0) {
         console.warn("Pre-export checks found issues:", errors);
       }
       
       const { jsPDF } = window.jspdf;
       this.pdf = new jsPDF('p', 'pt', [595, 842]);
       
       const total = pages.length;
       for (let i = 0; i < total; i++) {
         if (i > 0) {
           this.pdf.addPage();
         }
         
         const canvas = await this.renderPageToCanvas(pages[i].element || pages[i]);
         await this.addPageToPdf(this.pdf, canvas, i + 1);
         this.addHyperlinks(this.pdf, project, i + 1);
         
         if (typeof onProgress === 'function') {
            onProgress(Math.round(((i + 1) / total) * 100));
         }
       }
       
       this.addBookmarks(this.pdf, project);
       const fileName = this.generateFileName(project);
       this.pdf.save(fileName);
       return true;
    } catch (err) {
       console.error("Failed to export PDF:", err);
       throw err;
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { PdfExporter };
}
