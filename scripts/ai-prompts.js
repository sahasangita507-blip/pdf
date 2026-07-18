/**
 * AI Gemini Prompt Generator Module for eBook Designer
 */

class AiPromptGenerator {
  /**
   * Generates a detailed prompt for an eBook cover image.
   * @param {Object} project - The project metadata
   * @returns {string} The prompt for Gemini.
   */
  generateCoverPrompt(project) {
    const title = project.title || 'Untitled';
    const subtitle = project.subtitle || '';
    const topic = project.topic || 'business';
    const brandColor = (project.company && project.company.primaryColor) ? project.company.primaryColor : 'corporate blue';
    const companyName = (project.company && project.company.name) ? project.company.name : 'our company';
    const industry = (project.keywords && project.keywords.length > 0) ? project.keywords.join(', ') : topic;

    return `Create a highly professional, premium eBook cover design for a book titled "${title}". 
The cover should feature visually striking, industry-relevant imagery related to ${topic} and ${industry}. 
Composition: 6:9 portrait aspect ratio (2000x3000px resolution), leaving clean negative space at the top and bottom for the title "${title}" and subtitle "${subtitle}".
Lighting and Style: Studio-quality lighting, modern corporate aesthetic, ultra-high resolution, photorealistic or sleek 3D vector style. 
Colors: Incorporate the brand color palette prominently featuring ${brandColor}. 
The overall vibe should be premium, authoritative, and engaging for professionals in the ${industry} sector representing ${companyName}. Do not include actual legible text in the generated image, only the visual background and design elements tailored for text overlay.`;
  }

  /**
   * Generates a prompt for a chapter-specific image or infographic.
   * @param {Object} chapter - Chapter details
   * @param {Object} project - The project metadata.
   * @param {string} imageType - 'infographic' | 'process' | 'comparison' | 'statistics' | 'timeline' | 'concept' | 'educational'
   * @returns {string} The prompt.
   */
  generateChapterImagePrompt(chapter, project, imageType) {
    const chapterTitle = chapter.title || 'Chapter';
    const brandColor = (project.company && project.company.primaryColor) ? project.company.primaryColor : 'blue';
    const topic = project.topic || 'business';

    let sizeAndStyle = '1920x1080px landscape resolution';
    if (['process', 'timeline'].includes(imageType)) {
      sizeAndStyle = '1920x1080px landscape resolution';
    } else if (['statistics', 'comparison', 'infographic'].includes(imageType)) {
      sizeAndStyle = '1080x1080px square resolution';
    }

    let typeDescription = '';
    switch(imageType) {
      case 'infographic':
        typeDescription = 'a clean, modern data infographic with charts, icons, and structured layout';
        break;
      case 'process':
        typeDescription = 'a step-by-step process flowchart or diagram';
        break;
      case 'comparison':
        typeDescription = 'a side-by-side comparison visual or balance diagram';
        break;
      case 'statistics':
        typeDescription = 'a bold statistical highlight visual featuring charts, graphs, or large stylized numbers';
        break;
      case 'timeline':
        typeDescription = 'a chronological timeline graphic showing progression or history';
        break;
      case 'concept':
        typeDescription = 'an abstract, conceptual illustration representing the core ideas';
        break;
      case 'educational':
        typeDescription = 'an educational, explanatory diagram breaking down complex information clearly';
        break;
      default:
        typeDescription = 'a professional corporate illustration';
    }

    return `Create ${typeDescription} for a book chapter titled "${chapterTitle}" about ${topic}. 
Design requirements: Professional, corporate aesthetic suitable for an eBook. 
Background: Clean, minimalist white or light-grey background to allow content to stand out.
Colors: Accents and primary elements should use the brand color ${brandColor}.
Format: ${sizeAndStyle}. 
The visual should be highly polished, vector-style or sleek 3D isometric style, conveying clarity and professionalism. Do not include specific legible text, but use placeholders, generic UI elements, or icons that represent the content.`;
  }

  generateInfographicPrompt(chapter, project) {
    return this.generateChapterImagePrompt(chapter, project, 'infographic');
  }

  generateTableOfContentsPrompt(project) {
    const brandColor = (project.company && project.company.primaryColor) ? project.company.primaryColor : 'blue';
    return `Create a clean, elegant background design for a Table of Contents page in an eBook about ${project.topic || 'business'}. 
The image should be 1920x1080px (landscape) or 8.5x11 aspect ratio (portrait) depending on the page layout. 
Style: Minimalist, professional, with subtle geometric patterns or soft gradients in the margins using the brand color ${brandColor}. 
Leave the central area completely blank or very light (white/off-white) to ensure text legibility. The design should frame the text area beautifully without distracting from the chapter list.`;
  }

  generateBackCoverPrompt(project) {
    const brandColor = (project.company && project.company.primaryColor) ? project.company.primaryColor : 'corporate blue';
    return `Create a professional back cover background design for an eBook titled "${project.title || 'Untitled'}". 
Resolution: 6:9 portrait aspect ratio (2000x3000px). 
Style: Cohesive with the front cover, but much cleaner and less busy to accommodate an author bio, book summary, and company logo. 
Design elements: Use subtle gradients or abstract modern shapes in ${brandColor}. Include a designated darker or bordered footer area for a barcode, ISBN, and website URL. Keep the middle section mostly clean negative space (white, dark, or soft gradient) for readable typography.`;
  }

  /**
   * Generates a prompt to enhance text content based on a specific mode.
   * @param {string} text - The original text.
   * @param {string} mode - 'rewrite' | 'expand' | 'grammar' | 'professional' | 'seo' | 'concise'
   * @returns {string} The prompt for the LLM.
   */
  enhanceContent(text, mode) {
    let instruction = '';
    switch(mode) {
      case 'rewrite':
        instruction = 'Rewrite the following text to improve flow, readability, and engagement while maintaining the original meaning.';
        break;
      case 'expand':
        instruction = 'Expand on the following text by adding more detail, examples, and context to make it more comprehensive.';
        break;
      case 'grammar':
        instruction = 'Proofread and correct any grammatical errors, spelling mistakes, and awkward phrasing in the following text. Make minimal changes to the tone.';
        break;
      case 'professional':
        instruction = 'Rewrite the following text to have a highly professional, corporate, and authoritative tone suitable for a premium eBook or whitepaper.';
        break;
      case 'seo':
        instruction = 'Optimize the following text for SEO. Improve keyword integration naturally, ensure compelling headings, and enhance readability for online audiences.';
        break;
      case 'concise':
        instruction = 'Summarize and make the following text more concise. Remove fluff and get straight to the point while retaining the core message.';
        break;
      default:
        instruction = 'Improve the following text.';
    }

    return `${instruction}\n\nOriginal Text:\n"""\n${text}\n"""\n\nPlease provide only the improved text in your response without conversational filler.`;
  }

  generateSeoContent(text, keywords) {
    const keywordString = Array.isArray(keywords) ? keywords.join(', ') : keywords;
    return `Optimize the following text for SEO targeting these specific keywords: ${keywordString}. 
Ensure the keywords are woven naturally into the text without keyword stuffing. Improve the structure with clear headings if applicable, and maintain an engaging, professional tone.

Original Text:
"""
${text}
"""\n\nPlease provide only the optimized text.`;
  }

  suggestChapterStructure(title, keywords, audience) {
    const keywordString = Array.isArray(keywords) ? keywords.join(', ') : (keywords || 'relevant industry topics');
    return `Act as an expert eBook author and structural editor. I am writing an eBook titled "${title}". 
Target Audience: ${audience}. 
Key Topics/Keywords: ${keywordString}.

Please suggest a comprehensive chapter structure for this eBook. There must be a minimum of 5 chapters. The flow should be logical, starting from an introduction/foundation, moving into advanced concepts or core methodologies, and ending with a strong conclusion/action plan.

Return your response EXCLUSIVELY as a valid JSON array of chapter objects inside a markdown code block. Do not include any other text. 

Example format:
\`\`\`json
[
  {
    "title": "Chapter 1: ...",
    "description": "Brief summary of what this chapter covers...",
    "subchapters": ["Subtopic 1", "Subtopic 2"]
  }
]
\`\`\``;
  }

  generateCtaContent(project) {
    const company = (project.company && project.company.name) ? project.company.name : 'our company';
    return `Write a compelling Call to Action (CTA) page for the end of an eBook about ${project.topic || 'the topic'}. 
The CTA should encourage the reader to take the next step with ${company} (e.g., schedule a consultation, visit the website, or try a software product). 
Keep it persuasive, professional, and benefit-driven. Include a catchy headline, 2-3 bullet points of value, and a strong final action statement.`;
  }

  generateAboutCompanyContent(project) {
    const company = (project.company && project.company.name) ? project.company.name : 'The Company';
    return `Write a professional "About the Company" section for an eBook. 
Company Name: ${company}.
Industry/Topic: ${project.topic || 'the industry'}.
This section should build trust and authority. Highlight the company's expertise in the industry, their mission, and why they are uniquely positioned to solve the reader's problems. Keep the tone corporate but accessible.`;
  }

  getAllPrompts(project) {
    const chapterDummy = { title: '[Insert Chapter Title]' };
    return [
      { name: 'Cover Design', prompt: this.generateCoverPrompt(project) },
      { name: 'Table of Contents Background', prompt: this.generateTableOfContentsPrompt(project) },
      { name: 'Chapter Infographic', prompt: this.generateInfographicPrompt(chapterDummy, project) },
      { name: 'Chapter Process Diagram', prompt: this.generateChapterImagePrompt(chapterDummy, project, 'process') },
      { name: 'Back Cover Design', prompt: this.generateBackCoverPrompt(project) },
      { name: 'Call to Action Copy', prompt: this.generateCtaContent(project) },
      { name: 'About Company Copy', prompt: this.generateAboutCompanyContent(project) }
    ];
  }
}

/**
 * Applies keyword highlighting or hyperlinking to HTML content.
 * @param {string} htmlContent - The original HTML string.
 * @param {string[]} keywords - Array of keywords to match.
 * @param {Object} options - Options for highlighting { style: 'bold'|'highlight'|'color'|'hyperlink', color: '#ffff00', url: 'http://...' }
 * @returns {string} The modified HTML.
 */
function applyKeywordHighlighting(htmlContent, keywords, options = {}) {
  if (!keywords || keywords.length === 0 || !htmlContent) return htmlContent;
  
  let modifiedContent = htmlContent;
  const style = options.style || 'highlight';
  const color = options.color || '#ffff00';
  const url = options.url || '#';

  // Sort keywords by length descending so longer phrases match before their sub-words
  const sortedKeywords = [...keywords].sort((a, b) => b.length - a.length);

  // Parse HTML into blocks (e.g., paragraphs) to control frequency
  // Using a simple regex approach for non-DOM environments
  const paragraphRegex = /<p\b[^>]*>(.*?)<\/p>/gi;
  
  // If the content doesn't have <p> tags, we'll wrap it temporarily or just process the whole string.
  // For simplicity, let's treat the whole thing as one block if no <p> tags are found.
  const hasParagraphs = paragraphRegex.test(htmlContent);
  paragraphRegex.lastIndex = 0; // reset regex state
  
  if (hasParagraphs) {
    modifiedContent = modifiedContent.replace(paragraphRegex, (match, pContent) => {
      let newPContent = processTextContent(pContent, sortedKeywords, style, color, url);
      return match.replace(pContent, newPContent);
    });
  } else {
    modifiedContent = processTextContent(modifiedContent, sortedKeywords, style, color, url);
  }

  return modifiedContent;
}

function processTextContent(textContent, sortedKeywords, style, color, url) {
  let newContent = textContent;
  const replacedInThisParagraph = new Set();

  sortedKeywords.forEach(keyword => {
    const lowerKeyword = keyword.toLowerCase();
    if (replacedInThisParagraph.has(lowerKeyword)) return;

    // Escape regex chars
    const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match whole words, not inside HTML tags (negative lookahead for > without preceding <)
    const regex = new RegExp(`(?![^<]*>)\\b(${escapedKeyword})\\b`, 'i');

    if (regex.test(newContent)) {
      replacedInThisParagraph.add(lowerKeyword);
      
      let replacement = '$1';
      switch (style) {
        case 'bold':
          replacement = `<strong>$1</strong>`;
          break;
        case 'highlight':
          replacement = `<mark style="background-color: ${color};">$1</mark>`;
          break;
        case 'color':
          replacement = `<span style="color: ${color};">$1</span>`;
          break;
        case 'hyperlink':
          replacement = `<a href="${url}" style="color: ${color}; text-decoration: underline;">$1</a>`;
          break;
      }

      // Replace only the first occurrence in the text block to prevent over-linking
      newContent = newContent.replace(regex, replacement);
    }
  });
  
  return newContent;
}

/**
 * Generates an HTML Table of Contents based on a pages array.
 * @param {Array} pages - Array of page objects, e.g., [{ title: 'Intro', pageNumber: 1 }, ...]
 * @returns {string} HTML string for the TOC.
 */
function generateTableOfContents(pages) {
  if (!pages || pages.length === 0) return '<div class="toc-empty">No content available</div>';

  let html = `<div class="table-of-contents" style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
  <h2 style="text-align: center; font-size: 32px; font-weight: 700; margin-bottom: 40px; text-transform: uppercase; letter-spacing: 2px;">Table of Contents</h2>
  <ul style="list-style: none; padding: 0; margin: 0;">`;

  pages.forEach(page => {
    if (page.title) {
      html += `
      <li style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 16px; font-size: 20px;">
        <span class="toc-title" style="background: transparent; padding-right: 12px; z-index: 1; font-weight: 500;">${page.title}</span>
        <span class="toc-leader" style="flex-grow: 1; border-bottom: 2px dotted #aaa; margin: 0 10px; position: relative; top: -4px;"></span>
        <span class="toc-page" style="background: transparent; padding-left: 12px; z-index: 1; font-weight: 600;">${page.pageNumber || ''}</span>
      </li>`;
    }
  });

  html += `
  </ul>
</div>`;

  return html;
}

// Export for ES modules or CommonJS
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AiPromptGenerator,
    applyKeywordHighlighting,
    generateTableOfContents
  };
} else if (typeof window !== 'undefined') {
  window.AiPromptGenerator = AiPromptGenerator;
  window.applyKeywordHighlighting = applyKeywordHighlighting;
  window.generateTableOfContents = generateTableOfContents;
}
