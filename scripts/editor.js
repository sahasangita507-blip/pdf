// Editor Engine - manages the visual eBook editing experience
class EditorEngine {
  constructor(options) {
    // options: { canvasEl, thumbnailRailEl, propertiesPanelEl, store, onPageChange }
    this.options = options || {};
    this.canvas = this.options.canvasEl;
    this.thumbnailRailEl = this.options.thumbnailRailEl;
    this.propertiesPanelEl = this.options.propertiesPanelEl;
    this.store = this.options.store;
    this.onPageChange = this.options.onPageChange || (() => {});
    
    this.currentPageIndex = 0;
    this.pages = [];
    this.selectedElementId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.zoom = 1.0;
    
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0, elX: 0, elY: 0 };
    
    this.isResizing = false;
    this.resizeHandle = null;
    this.resizeStart = { x: 0, y: 0, elX: 0, elY: 0, elW: 0, elH: 0 };
    
    this.clipboard = null;
    this.editingText = false;
    
    this.setupEventListeners();
  }

  // --- Core Event Listeners ---
  setupEventListeners() {
    if (!this.canvas) return;

    // Canvas mousedown (select, drag start, resize start)
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.editingText && e.target.closest('.text-toolbar')) return;
      if (this.editingText && e.target.closest('.element-selected') && e.target.contentEditable === "true") return;
      
      if (this.editingText) {
        this.finishTextEditing();
      }

      if (e.target.classList.contains('resize-handle')) {
        this.startResize(e);
        return;
      }

      const elNode = e.target.closest('.page-element');
      if (elNode) {
        this.selectElement(elNode.dataset.elementId);
        this.startDrag(e, elNode);
      } else {
        this.deselectAll();
      }
    });

    // Canvas double click (edit text)
    this.canvas.addEventListener('dblclick', (e) => {
      const elNode = e.target.closest('.page-element');
      if (elNode && elNode.dataset.elementType === 'text') {
        this.startTextEditing(elNode);
      }
    });

    // Global mousemove (drag, resize)
    document.addEventListener('mousemove', (e) => {
      if (this.isDragging) {
        this.handleDrag(e);
      } else if (this.isResizing) {
        this.handleResize(e);
      }
    });

    // Global mouseup (drag end, resize end)
    document.addEventListener('mouseup', (e) => {
      if (this.isDragging) {
        this.endDrag(e);
      }
      if (this.isResizing) {
        this.endResize(e);
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (this.editingText || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.selectedElementId) {
          this.removeElement(this.selectedElementId);
        }
      } else if (cmdOrCtrl && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        this.undo();
      } else if (cmdOrCtrl && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault();
        this.redo();
      } else if (cmdOrCtrl && e.key === 'c') {
        if (this.selectedElementId) {
          const el = this.getElement(this.selectedElementId);
          this.clipboard = JSON.parse(JSON.stringify(el));
        }
      } else if (cmdOrCtrl && e.key === 'v') {
        if (this.clipboard) {
          const newEl = JSON.parse(JSON.stringify(this.clipboard));
          newEl.id = this.generateId();
          newEl.x += 20;
          newEl.y += 20;
          this.currentPage.elements.push(newEl);
          this.saveState();
          this.renderPage(this.currentPageIndex);
          this.selectElement(newEl.id);
        }
      } else if (e.key === 'Escape') {
        this.deselectAll();
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (this.selectedElementId) {
          e.preventDefault();
          const amount = e.shiftKey ? 10 : 1;
          const el = this.getElement(this.selectedElementId);
          if (e.key === 'ArrowUp') el.y -= amount;
          if (e.key === 'ArrowDown') el.y += amount;
          if (e.key === 'ArrowLeft') el.x -= amount;
          if (e.key === 'ArrowRight') el.x += amount;
          
          // Constrain
          el.x = Math.max(0, Math.min(el.x, 794 - el.width));
          el.y = Math.max(0, Math.min(el.y, 1123 - el.height));
          
          this.renderPage(this.currentPageIndex);
          this.selectElement(el.id);
        }
      }
    });
  }

  // --- 1. Page Management ---
  init(project) {
    this.pages = project.pages || [];
    if (this.pages.length === 0) {
      this.pages.push(this.createEmptyPage('cover'));
    }
    this.renderThumbnails();
    this.selectPage(0);
    this.saveState(); // Initial state
  }

  createEmptyPage(type = 'content') {
    return {
      id: this.generateId(),
      type: type,
      elements: []
    };
  }

  get currentPage() {
    return this.pages[this.currentPageIndex];
  }

  renderPage(pageIndex) {
    if (!this.canvas || !this.pages[pageIndex]) return;
    const page = this.pages[pageIndex];
    
    // Clear canvas
    this.canvas.innerHTML = '';
    
    // Render elements
    page.elements.forEach(el => {
      const elNode = document.createElement('div');
      elNode.className = 'page-element';
      elNode.dataset.elementId = el.id;
      elNode.dataset.elementType = el.type;
      
      elNode.style.position = 'absolute';
      elNode.style.left = `${el.x}px`;
      elNode.style.top = `${el.y}px`;
      elNode.style.width = `${el.width}px`;
      elNode.style.height = `${el.height}px`;
      elNode.style.zIndex = el.zIndex || 1;
      
      if (el.type === 'text') {
        const contentNode = document.createElement('div');
        contentNode.className = 'element-content';
        contentNode.innerHTML = el.content;
        contentNode.style.fontFamily = el.fontFamily || 'Arial';
        contentNode.style.fontSize = `${el.fontSize || 16}px`;
        contentNode.style.color = el.color || '#000000';
        contentNode.style.textAlign = el.textAlign || 'left';
        contentNode.style.fontWeight = el.fontWeight || 'normal';
        contentNode.style.fontStyle = el.fontStyle || 'normal';
        contentNode.style.textDecoration = el.textDecoration || 'none';
        contentNode.style.width = '100%';
        contentNode.style.height = '100%';
        contentNode.style.overflow = 'hidden';
        contentNode.style.wordBreak = 'break-word';
        elNode.appendChild(contentNode);
      } else if (el.type === 'image' || el.type === 'logo') {
        const imgNode = document.createElement('img');
        imgNode.src = el.src || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" fill="%23ddd"><rect width="100%" height="100%"/></svg>';
        imgNode.style.width = '100%';
        imgNode.style.height = '100%';
        imgNode.style.objectFit = 'cover';
        imgNode.draggable = false;
        elNode.appendChild(imgNode);
      }
      
      this.canvas.appendChild(elNode);
    });
    
    if (this.selectedElementId) {
      this.selectElement(this.selectedElementId);
    }
  }

  addPage(type = 'content', afterIndex = this.currentPageIndex) {
    const newPage = this.createEmptyPage(type);
    this.pages.splice(afterIndex + 1, 0, newPage);
    this.renderThumbnails();
    this.selectPage(afterIndex + 1);
    this.saveState();
  }

  deletePage(index) {
    if (this.pages.length <= 1) {
      alert("Cannot delete the last page.");
      return;
    }
    if (confirm("Are you sure you want to delete this page?")) {
      this.pages.splice(index, 1);
      if (this.currentPageIndex >= this.pages.length) {
        this.currentPageIndex = this.pages.length - 1;
      }
      this.renderThumbnails();
      this.selectPage(this.currentPageIndex);
      this.saveState();
    }
  }

  duplicatePage(index) {
    const pageToClone = this.pages[index];
    const newPage = JSON.parse(JSON.stringify(pageToClone));
    newPage.id = this.generateId();
    newPage.elements.forEach(el => el.id = this.generateId()); // new IDs for elements
    this.pages.splice(index + 1, 0, newPage);
    this.renderThumbnails();
    this.selectPage(index + 1);
    this.saveState();
  }

  reorderPages(fromIndex, toIndex) {
    const page = this.pages.splice(fromIndex, 1)[0];
    this.pages.splice(toIndex, 0, page);
    if (this.currentPageIndex === fromIndex) {
      this.currentPageIndex = toIndex;
    } else if (fromIndex < this.currentPageIndex && toIndex >= this.currentPageIndex) {
      this.currentPageIndex--;
    } else if (fromIndex > this.currentPageIndex && toIndex <= this.currentPageIndex) {
      this.currentPageIndex++;
    }
    this.renderThumbnails();
    this.selectPage(this.currentPageIndex);
    this.saveState();
  }

  renderThumbnails() {
    if (!this.thumbnailRailEl) return;
    this.thumbnailRailEl.innerHTML = '';
    
    this.pages.forEach((page, index) => {
      const thumb = document.createElement('div');
      thumb.className = `thumbnail ${index === this.currentPageIndex ? 'active' : ''}`;
      thumb.dataset.index = index;
      
      const thumbContent = document.createElement('div');
      thumbContent.className = 'thumbnail-content';
      // Basic mini-render (could be improved with actual scaling)
      thumbContent.innerHTML = `<span class="page-num">${index + 1}</span><div class="page-type-badge">${page.type}</div>`;
      
      thumb.appendChild(thumbContent);
      
      thumb.addEventListener('click', () => this.selectPage(index));
      
      // Add small action buttons
      const actions = document.createElement('div');
      actions.className = 'thumbnail-actions';
      actions.innerHTML = `
        <button onclick="event.stopPropagation(); editor.duplicatePage(${index})">Dup</button>
        <button onclick="event.stopPropagation(); editor.deletePage(${index})">Del</button>
      `;
      thumb.appendChild(actions);
      
      this.thumbnailRailEl.appendChild(thumb);
    });
    
    // In a real app, initialize SortableJS on this.thumbnailRailEl here
  }

  selectPage(index) {
    this.currentPageIndex = index;
    this.deselectAll();
    this.renderThumbnails();
    this.renderPage(index);
    this.onPageChange(index);
  }

  // --- 2. Element Management ---
  getElement(elementId) {
    return this.currentPage.elements.find(el => el.id === elementId);
  }

  addElement(type, options = {}) {
    const el = {
      id: this.generateId(),
      type: type,
      x: options.x || 100,
      y: options.y || 100,
      width: options.width || 200,
      height: options.height || (type === 'text' ? 50 : 200),
      zIndex: this.currentPage.elements.length + 1
    };

    if (type === 'text') {
      el.content = options.content || 'Double click to edit text';
      el.fontSize = options.fontSize || 16;
      el.color = options.color || '#000000';
    } else if (type === 'image' || type === 'logo') {
      el.src = options.src || '';
    }

    this.currentPage.elements.push(el);
    this.saveState();
    this.renderPage(this.currentPageIndex);
    this.selectElement(el.id);
  }

  removeElement(elementId) {
    this.currentPage.elements = this.currentPage.elements.filter(el => el.id !== elementId);
    if (this.selectedElementId === elementId) {
      this.selectedElementId = null;
    }
    this.saveState();
    this.renderPage(this.currentPageIndex);
  }

  selectElement(elementId) {
    if (this.editingText && this.selectedElementId !== elementId) {
      this.finishTextEditing();
    }
    
    this.deselectAll();
    this.selectedElementId = elementId;
    
    const elNode = this.canvas.querySelector(`[data-element-id="${elementId}"]`);
    if (elNode) {
      elNode.classList.add('element-selected');
      this.addResizeHandles(elNode);
      
      const elData = this.getElement(elementId);
      this.updatePropertiesPanel(elData);
    }
  }

  deselectAll() {
    this.selectedElementId = null;
    const selected = this.canvas.querySelectorAll('.element-selected');
    selected.forEach(el => {
      el.classList.remove('element-selected');
      const handles = el.querySelectorAll('.resize-handle, .text-toolbar');
      handles.forEach(h => h.remove());
    });
    
    if (this.propertiesPanelEl) {
      this.propertiesPanelEl.innerHTML = '<div class="panel-placeholder">Select an element or page to edit properties</div>';
    }
  }

  updateElement(elementId, props) {
    const el = this.getElement(elementId);
    if (el) {
      Object.assign(el, props);
      this.saveState();
      this.renderPage(this.currentPageIndex);
      this.selectElement(elementId); // Reselect to update panel/handles
    }
  }

  duplicateElement(elementId) {
    const el = this.getElement(elementId);
    if (el) {
      const newEl = JSON.parse(JSON.stringify(el));
      newEl.id = this.generateId();
      newEl.x += 20;
      newEl.y += 20;
      newEl.zIndex = this.currentPage.elements.length + 1;
      this.currentPage.elements.push(newEl);
      this.saveState();
      this.renderPage(this.currentPageIndex);
      this.selectElement(newEl.id);
    }
  }

  bringToFront(elementId) {
    const el = this.getElement(elementId);
    if (el) {
      const maxZ = Math.max(...this.currentPage.elements.map(e => e.zIndex || 0), 0);
      el.zIndex = maxZ + 1;
      this.saveState();
      this.renderPage(this.currentPageIndex);
      this.selectElement(elementId);
    }
  }

  sendToBack(elementId) {
    const el = this.getElement(elementId);
    if (el) {
      const minZ = Math.min(...this.currentPage.elements.map(e => e.zIndex || 0), 0);
      el.zIndex = minZ - 1;
      this.saveState();
      this.renderPage(this.currentPageIndex);
      this.selectElement(elementId);
    }
  }

  // --- 3. Drag and Drop ---
  startDrag(e, elNode) {
    if (this.editingText || e.target.classList.contains('resize-handle')) return;
    
    this.isDragging = true;
    const el = this.getElement(elNode.dataset.elementId);
    
    // Calculate mouse position relative to canvas
    const canvasRect = this.canvas.getBoundingClientRect();
    const mouseX = (e.clientX - canvasRect.left) / this.zoom;
    const mouseY = (e.clientY - canvasRect.top) / this.zoom;

    this.dragStart = {
      x: mouseX,
      y: mouseY,
      elX: el.x,
      elY: el.y
    };
    
    // Add position indicator
    const indicator = document.createElement('div');
    indicator.id = 'pos-indicator';
    indicator.style.position = 'absolute';
    indicator.style.top = '-25px';
    indicator.style.left = '0';
    indicator.style.background = '#000';
    indicator.style.color = '#fff';
    indicator.style.padding = '2px 5px';
    indicator.style.fontSize = '12px';
    indicator.style.borderRadius = '3px';
    indicator.innerText = `${Math.round(el.x)}, ${Math.round(el.y)}`;
    elNode.appendChild(indicator);
  }

  handleDrag(e) {
    if (!this.selectedElementId) return;
    
    const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"]`);
    const el = this.getElement(this.selectedElementId);
    
    const canvasRect = this.canvas.getBoundingClientRect();
    const mouseX = (e.clientX - canvasRect.left) / this.zoom;
    const mouseY = (e.clientY - canvasRect.top) / this.zoom;
    
    let deltaX = mouseX - this.dragStart.x;
    let deltaY = mouseY - this.dragStart.y;
    
    let newX = this.dragStart.elX + deltaX;
    let newY = this.dragStart.elY + deltaY;
    
    // Snap to grid (8px)
    if (e.shiftKey) {
      newX = Math.round(newX / 8) * 8;
      newY = Math.round(newY / 8) * 8;
    }
    
    // Constrain to page bounds (794x1123)
    newX = Math.max(0, Math.min(newX, 794 - el.width));
    newY = Math.max(0, Math.min(newY, 1123 - el.height));
    
    // Update DOM
    elNode.style.left = `${newX}px`;
    elNode.style.top = `${newY}px`;
    
    // Update indicator
    const indicator = elNode.querySelector('#pos-indicator');
    if (indicator) {
      indicator.innerText = `${Math.round(newX)}, ${Math.round(newY)}`;
    }
  }

  endDrag(e) {
    this.isDragging = false;
    if (this.selectedElementId) {
      const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"]`);
      if (elNode) {
        const indicator = elNode.querySelector('#pos-indicator');
        if (indicator) indicator.remove();
        
        const el = this.getElement(this.selectedElementId);
        el.x = parseFloat(elNode.style.left);
        el.y = parseFloat(elNode.style.top);
        this.saveState();
        this.updatePropertiesPanel(el);
      }
    }
  }

  // --- 4. Resize Handles ---
  addResizeHandles(elNode) {
    const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    handles.forEach(pos => {
      const handle = document.createElement('div');
      handle.className = `resize-handle ${pos}`;
      handle.dataset.pos = pos;
      handle.style.position = 'absolute';
      handle.style.width = '10px';
      handle.style.height = '10px';
      handle.style.background = '#007BFF';
      handle.style.border = '1px solid #fff';
      
      // Position handles
      if (pos.includes('n')) handle.style.top = '-5px';
      if (pos.includes('s')) handle.style.bottom = '-5px';
      if (pos.includes('w')) handle.style.left = '-5px';
      if (pos.includes('e')) handle.style.right = '-5px';
      
      if (pos === 'n' || pos === 's') {
        handle.style.left = 'calc(50% - 5px)';
        handle.style.cursor = 'ns-resize';
      }
      if (pos === 'e' || pos === 'w') {
        handle.style.top = 'calc(50% - 5px)';
        handle.style.cursor = 'ew-resize';
      }
      if (pos === 'nw' || pos === 'se') handle.style.cursor = 'nwse-resize';
      if (pos === 'ne' || pos === 'sw') handle.style.cursor = 'nesw-resize';
      
      elNode.appendChild(handle);
    });
  }

  startResize(e) {
    e.stopPropagation();
    this.isResizing = true;
    this.resizeHandle = e.target.dataset.pos;
    
    const canvasRect = this.canvas.getBoundingClientRect();
    this.resizeStart = {
      x: (e.clientX - canvasRect.left) / this.zoom,
      y: (e.clientY - canvasRect.top) / this.zoom,
      elX: parseFloat(e.target.parentElement.style.left),
      elY: parseFloat(e.target.parentElement.style.top),
      elW: parseFloat(e.target.parentElement.style.width),
      elH: parseFloat(e.target.parentElement.style.height)
    };
  }

  handleResize(e) {
    if (!this.selectedElementId) return;
    
    const canvasRect = this.canvas.getBoundingClientRect();
    const mouseX = (e.clientX - canvasRect.left) / this.zoom;
    const mouseY = (e.clientY - canvasRect.top) / this.zoom;
    
    const deltaX = mouseX - this.resizeStart.x;
    const deltaY = mouseY - this.resizeStart.y;
    
    let newX = this.resizeStart.elX;
    let newY = this.resizeStart.elY;
    let newW = this.resizeStart.elW;
    let newH = this.resizeStart.elH;
    
    const maintainAspect = e.shiftKey;
    const aspect = this.resizeStart.elW / this.resizeStart.elH;
    
    if (this.resizeHandle.includes('e')) newW += deltaX;
    if (this.resizeHandle.includes('w')) { newW -= deltaX; newX += deltaX; }
    if (this.resizeHandle.includes('s')) newH += deltaY;
    if (this.resizeHandle.includes('n')) { newH -= deltaY; newY += deltaY; }
    
    // Min size
    if (newW < 20) { newX -= (20 - newW); newW = 20; }
    if (newH < 20) { newY -= (20 - newH); newH = 20; }
    
    if (maintainAspect && ['nw', 'ne', 'sw', 'se'].includes(this.resizeHandle)) {
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        newH = newW / aspect;
        if (this.resizeHandle.includes('n')) {
          newY = this.resizeStart.elY + (this.resizeStart.elH - newH);
        }
      } else {
        newW = newH * aspect;
        if (this.resizeHandle.includes('w')) {
          newX = this.resizeStart.elX + (this.resizeStart.elW - newW);
        }
      }
    }
    
    const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"]`);
    elNode.style.left = `${newX}px`;
    elNode.style.top = `${newY}px`;
    elNode.style.width = `${newW}px`;
    elNode.style.height = `${newH}px`;
  }

  endResize(e) {
    this.isResizing = false;
    this.resizeHandle = null;
    if (this.selectedElementId) {
      const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"]`);
      if (elNode) {
        const el = this.getElement(this.selectedElementId);
        el.x = parseFloat(elNode.style.left);
        el.y = parseFloat(elNode.style.top);
        el.width = parseFloat(elNode.style.width);
        el.height = parseFloat(elNode.style.height);
        this.saveState();
        this.updatePropertiesPanel(el);
      }
    }
  }

  // --- 5. Text Editing ---
  startTextEditing(elNode) {
    this.editingText = true;
    const contentNode = elNode.querySelector('.element-content');
    contentNode.contentEditable = 'true';
    contentNode.focus();
    
    // Select all text
    const range = document.createRange();
    range.selectNodeContents(contentNode);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    
    // Show toolbar
    this.showTextToolbar(elNode);
    
    // Handle specific keys
    contentNode.onkeydown = (e) => {
      if (e.key === 'Escape') {
        this.finishTextEditing();
      }
    };
  }

  showTextToolbar(elNode) {
    const toolbar = document.createElement('div');
    toolbar.className = 'text-toolbar';
    toolbar.style.position = 'absolute';
    toolbar.style.top = '-40px';
    toolbar.style.left = '0';
    toolbar.style.background = '#fff';
    toolbar.style.border = '1px solid #ccc';
    toolbar.style.padding = '5px';
    toolbar.style.display = 'flex';
    toolbar.style.gap = '5px';
    toolbar.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
    toolbar.style.zIndex = '1000';
    
    toolbar.innerHTML = `
      <button onclick="editor.applyTextFormat('bold')"><b>B</b></button>
      <button onclick="editor.applyTextFormat('italic')"><i>I</i></button>
      <button onclick="editor.applyTextFormat('underline')"><u>U</u></button>
    `;
    
    elNode.appendChild(toolbar);
  }

  applyTextFormat(format, value = null) {
    document.execCommand(format, false, value);
    // Keep focus
    if (this.selectedElementId) {
      const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"] .element-content`);
      if (elNode) elNode.focus();
    }
  }

  finishTextEditing() {
    this.editingText = false;
    if (this.selectedElementId) {
      const elNode = this.canvas.querySelector(`[data-element-id="${this.selectedElementId}"]`);
      if (elNode) {
        const contentNode = elNode.querySelector('.element-content');
        if (contentNode) {
          contentNode.contentEditable = 'false';
          const el = this.getElement(this.selectedElementId);
          el.content = contentNode.innerHTML;
          this.saveState();
        }
        const toolbar = elNode.querySelector('.text-toolbar');
        if (toolbar) toolbar.remove();
      }
    }
  }

  // --- 6. Image Elements ---
  uploadImage(elementId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          this.updateElement(elementId, { src: event.target.result });
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }

  replaceImage(elementId) {
    this.uploadImage(elementId);
  }

  // --- 7. Layout Templates ---
  applyLayout(layoutType) {
    this.currentPage.elements = []; // clear
    const pageW = 794;
    const pageH = 1123;
    const m = 40; // margin
    
    switch (layoutType) {
      case 'full-content':
        this.addElement('text', { x: m, y: m, width: pageW - 2*m, height: pageH - 2*m, content: 'Content goes here' });
        break;
      case 'full-image':
        this.addElement('image', { x: 0, y: 0, width: pageW, height: pageH });
        break;
      case 'split-left':
        this.addElement('text', { x: m, y: m, width: (pageW/2) - 1.5*m, height: pageH - 2*m, content: 'Text left' });
        this.addElement('image', { x: pageW/2 + m/2, y: m, width: (pageW/2) - 1.5*m, height: pageH - 2*m });
        break;
      case 'split-right':
        this.addElement('image', { x: m, y: m, width: (pageW/2) - 1.5*m, height: pageH - 2*m });
        this.addElement('text', { x: pageW/2 + m/2, y: m, width: (pageW/2) - 1.5*m, height: pageH - 2*m, content: 'Text right' });
        break;
      case 'content-with-header':
        this.addElement('text', { x: m, y: m, width: pageW - 2*m, height: 60, content: '<h1>Heading</h1>' });
        this.addElement('text', { x: m, y: m + 80, width: pageW - 2*m, height: pageH - 3*m - 80, content: 'Body text' });
        break;
      case 'quote-page':
        this.addElement('text', { x: m*2, y: pageH/2 - 100, width: pageW - 4*m, height: 200, content: '<h2 style="text-align:center; font-style:italic">"Inspiring Quote Here"</h2>' });
        break;
      case 'chapter-intro':
        this.addElement('text', { x: m, y: pageH/3, width: pageW - 2*m, height: 50, content: '<h3 style="color:#666">Chapter 1</h3>' });
        this.addElement('text', { x: m, y: pageH/3 + 60, width: pageW - 2*m, height: 100, content: '<h1 style="font-size:48px">Chapter Title</h1>' });
        break;
      case 'cta-page':
        this.addElement('text', { x: m, y: pageH/2 - 150, width: pageW - 2*m, height: 100, content: '<h1 style="text-align:center">Call to Action</h1>' });
        this.addElement('text', { x: m, y: pageH/2 - 30, width: pageW - 2*m, height: 50, content: '<p style="text-align:center">Description of offer</p>' });
        this.addElement('text', { x: pageW/2 - 100, y: pageH/2 + 50, width: 200, height: 50, content: '<div style="background:#007bff;color:#fff;text-align:center;line-height:50px;border-radius:25px;font-weight:bold">Click Here</div>' });
        break;
      case 'cover':
        this.addElement('image', { x: 0, y: 0, width: pageW, height: pageH });
        this.addElement('text', { x: m, y: pageH/3, width: pageW - 2*m, height: 150, content: '<h1 style="text-align:center;font-size:64px;color:#fff">Book Title</h1>' });
        this.addElement('text', { x: m, y: pageH - 100, width: pageW - 2*m, height: 50, content: '<p style="text-align:center;color:#fff;font-size:24px">Author Name</p>' });
        break;
      case 'toc':
        this.addElement('text', { x: m, y: m, width: pageW - 2*m, height: 60, content: '<h1>Table of Contents</h1>' });
        this.addElement('text', { x: m, y: m + 80, width: pageW - 2*m, height: pageH - 2*m - 80, content: '<ul style="list-style:none;padding:0;line-height:2"><li>Chapter 1 ............... 1</li><li>Chapter 2 ............... 15</li></ul>' });
        break;
    }
    
    this.saveState();
    this.renderPage(this.currentPageIndex);
  }

  // --- 8. Undo/Redo ---
  saveState() {
    const currentState = JSON.stringify(this.pages);
    // Don't save if identical to last state
    if (this.undoStack.length > 0 && this.undoStack[this.undoStack.length - 1].data === currentState) {
      return;
    }
    
    this.undoStack.push({
      pageIndex: this.currentPageIndex,
      data: currentState
    });
    
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = []; // Clear redo on new action
  }

  undo() {
    if (this.undoStack.length > 1) { // Keep initial state
      const currentState = this.undoStack.pop();
      this.redoStack.push(currentState);
      
      const prevState = this.undoStack[this.undoStack.length - 1];
      this.pages = JSON.parse(prevState.data);
      
      // Try to restore page index if valid
      if (prevState.pageIndex < this.pages.length) {
        this.currentPageIndex = prevState.pageIndex;
      }
      
      this.deselectAll();
      this.renderThumbnails();
      this.renderPage(this.currentPageIndex);
    }
  }

  redo() {
    if (this.redoStack.length > 0) {
      const nextState = this.redoStack.pop();
      this.undoStack.push(nextState);
      
      this.pages = JSON.parse(nextState.data);
      if (nextState.pageIndex < this.pages.length) {
        this.currentPageIndex = nextState.pageIndex;
      }
      
      this.deselectAll();
      this.renderThumbnails();
      this.renderPage(this.currentPageIndex);
    }
  }

  // --- 9. Zoom ---
  setZoom(level) {
    this.zoom = level / 100;
    if (this.canvas) {
      this.canvas.style.transform = `scale(${this.zoom})`;
      this.canvas.style.transformOrigin = 'top center';
    }
  }

  zoomIn() {
    const levels = [50, 75, 100, 125, 150, 200];
    const currentPercent = Math.round(this.zoom * 100);
    const nextLevel = levels.find(l => l > currentPercent) || 200;
    this.setZoom(nextLevel);
  }

  zoomOut() {
    const levels = [50, 75, 100, 125, 150, 200];
    const currentPercent = Math.round(this.zoom * 100);
    const nextLevel = [...levels].reverse().find(l => l < currentPercent) || 50;
    this.setZoom(nextLevel);
  }

  zoomReset() {
    this.setZoom(100);
  }

  // --- 11. Properties Panel ---
  updatePropertiesPanel(element) {
    if (!this.propertiesPanelEl) return;
    
    if (!element) {
      this.propertiesPanelEl.innerHTML = '<div class="panel-placeholder">Select an element to edit properties</div>';
      return;
    }

    let html = `
      <div class="props-section">
        <h3>Position & Size</h3>
        <label>X: <input type="number" id="prop-x" value="${Math.round(element.x)}"></label>
        <label>Y: <input type="number" id="prop-y" value="${Math.round(element.y)}"></label>
        <label>W: <input type="number" id="prop-w" value="${Math.round(element.width)}"></label>
        <label>H: <input type="number" id="prop-h" value="${Math.round(element.height)}"></label>
      </div>
    `;

    if (element.type === 'text') {
      html += `
        <div class="props-section">
          <h3>Text Properties</h3>
          <label>Font Size: <input type="number" id="prop-fontsize" value="${element.fontSize || 16}"></label>
          <label>Color: <input type="color" id="prop-color" value="${element.color || '#000000'}"></label>
          <label>Align: 
            <select id="prop-align">
              <option value="left" ${element.textAlign === 'left' ? 'selected' : ''}>Left</option>
              <option value="center" ${element.textAlign === 'center' ? 'selected' : ''}>Center</option>
              <option value="right" ${element.textAlign === 'right' ? 'selected' : ''}>Right</option>
            </select>
          </label>
        </div>
      `;
    } else if (element.type === 'image' || element.type === 'logo') {
      html += `
        <div class="props-section">
          <h3>Image Properties</h3>
          <button id="prop-replace-img">Replace Image</button>
        </div>
      `;
    }
    
    html += `
      <div class="props-section actions">
        <button id="prop-dup">Duplicate</button>
        <button id="prop-del" style="color:red">Delete</button>
        <br>
        <button id="prop-front">Bring to Front</button>
        <button id="prop-back">Send to Back</button>
      </div>
    `;

    this.propertiesPanelEl.innerHTML = html;

    // Bind events
    const bindInput = (id, prop, isNumber = false) => {
      const el = document.getElementById(id);
      if (el) {
        el.onchange = (e) => {
          let val = e.target.value;
          if (isNumber) val = parseFloat(val);
          this.updateElement(element.id, { [prop]: val });
        };
      }
    };

    bindInput('prop-x', 'x', true);
    bindInput('prop-y', 'y', true);
    bindInput('prop-w', 'width', true);
    bindInput('prop-h', 'height', true);
    
    if (element.type === 'text') {
      bindInput('prop-fontsize', 'fontSize', true);
      bindInput('prop-color', 'color');
      bindInput('prop-align', 'textAlign');
    }
    
    if (element.type === 'image' || element.type === 'logo') {
      const btn = document.getElementById('prop-replace-img');
      if (btn) btn.onclick = () => this.replaceImage(element.id);
    }

    // Actions
    document.getElementById('prop-dup').onclick = () => this.duplicateElement(element.id);
    document.getElementById('prop-del').onclick = () => this.removeElement(element.id);
    document.getElementById('prop-front').onclick = () => this.bringToFront(element.id);
    document.getElementById('prop-back').onclick = () => this.sendToBack(element.id);
  }

  // --- 12. Serialization ---
  serializeCurrentPage() {
    return JSON.parse(JSON.stringify(this.currentPage));
  }

  deserializePage(pageData) {
    // Validate or sanitize if necessary
    return JSON.parse(JSON.stringify(pageData));
  }

  getProjectData() {
    return {
      pages: JSON.parse(JSON.stringify(this.pages)),
      version: '1.0'
    };
  }

  // --- Utils ---
  generateId() {
    return 'el_' + Math.random().toString(36).substr(2, 9);
  }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EditorEngine;
} else if (typeof window !== 'undefined') {
  window.EditorEngine = EditorEngine;
}
