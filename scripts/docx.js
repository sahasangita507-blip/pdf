function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsArrayBuffer(file);
  });
}

function htmlToPlainText(html) {
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = html;
  return tempDiv.textContent || tempDiv.innerText || "";
}

class DocxParser {
  constructor() {
    if (typeof mammoth === 'undefined') {
      console.warn("mammoth.js is not loaded. Make sure it's available globally via CDN.");
    }
  }

  async parseFile(file) {
    try {
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });
      const html = result.value;
      const textResult = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
      const text = textResult.value;
      const wordCount = text.split(/\s+/).filter(word => word.length > 0).length;
      
      const parsedStructure = this.parseHtml(html);
      
      return {
        html,
        text,
        chapters: parsedStructure.chapters,
        wordCount
      };
    } catch (error) {
      console.error("Error parsing DOCX file:", error);
      throw error;
    }
  }

  parseHtml(html) {
    return this.extractStructure(html);
  }

  extractStructure(html) {
    const container = document.createElement('div');
    container.innerHTML = html;
    
    const chapters = [];
    let currentChapter = null;
    let currentSubchapter = null;
    const paragraphs = [];
    const lists = [];
    
    currentChapter = { title: 'Chapter 1', content: [], subchapters: [] };
    
    for (const node of container.children) {
      const tagName = node.tagName.toLowerCase();
      
      if (tagName === 'h1') {
        if (currentChapter.content.length > 0 || currentChapter.subchapters.length > 0 || chapters.length > 0) {
           chapters.push(currentChapter);
        }
        currentChapter = {
          title: node.textContent,
          content: [],
          subchapters: []
        };
        currentSubchapter = null;
      } else if (tagName === 'h2' || tagName === 'h3') {
        currentSubchapter = {
          title: node.textContent,
          content: []
        };
        currentChapter.subchapters.push(currentSubchapter);
      } else {
        let target = currentSubchapter ? currentSubchapter.content : currentChapter.content;
        
        if (tagName === 'p') {
          target.push(node.outerHTML);
          paragraphs.push(node.textContent);
        } else if (tagName === 'ul' || tagName === 'ol') {
          target.push(node.outerHTML);
          lists.push(node.outerHTML);
        } else {
          target.push(node.outerHTML);
        }
      }
    }
    
    if (currentChapter.content.length > 0 || currentChapter.subchapters.length > 0 || currentChapter.title !== 'Chapter 1' || chapters.length === 0) {
      chapters.push(currentChapter);
    }
    
    return { chapters, paragraphs, lists };
  }

  extractKeywords(text) {
    const words = text.toLowerCase().split(/\W+/).filter(w => w.length > 4);
    const wordCounts = {};
    const stopWords = ['which', 'there', 'their', 'about', 'would', 'these', 'other', 'could', 'should', 'where'];
    
    words.forEach(w => {
      if (!stopWords.includes(w)) {
        wordCounts[w] = (wordCounts[w] || 0) + 1;
      }
    });
    
    const sortedWords = Object.keys(wordCounts).sort((a, b) => wordCounts[b] - wordCounts[a]);
    return sortedWords.slice(0, 10);
  }

  estimatePageCount(wordCount) {
    return Math.ceil(wordCount / 250);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DocxParser, readFileAsArrayBuffer, htmlToPlainText };
} else if (typeof window !== 'undefined') {
  window.DocxParser = DocxParser;
  window.readFileAsArrayBuffer = readFileAsArrayBuffer;
  window.htmlToPlainText = htmlToPlainText;
}
