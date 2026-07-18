class ProjectStore {
  constructor(storageKey = 'ebook_designer_projects') {
    this.storageKey = storageKey;
    this.autoSaveIntervals = {};
  }

  generateId() {
    return crypto.randomUUID ? crypto.randomUUID() : 'id_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  _getEmptyProject() {
    return {
      id: this.generateId(),
      title: 'Untitled Project',
      subtitle: '',
      author: '',
      company: { name: '', logo: '', website: '', colors: [], primaryColor: '', secondaryColor: '' },
      keywords: { primary: '', secondary: [], hyperlinkEnabled: true, hyperlinkUrl: '', highlightStyle: 'bold' },
      content: { raw: '', chapters: [], pages: [] },
      pages: [],
      branding: { font: 'Inter', primaryColor: '', secondaryColor: '', headerEnabled: true, footerEnabled: true, pageNumbersEnabled: true, pageNumberPosition: 'bottom-center', pageNumberFormat: '1' },
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      versions: []
    };
  }

  getAllProjects() {
    try {
      const data = localStorage.getItem(this.storageKey);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to parse projects from localStorage', e);
      return [];
    }
  }

  _saveAllProjects(projects) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(projects));
    } catch (e) {
      console.error('Failed to save projects to localStorage', e);
    }
  }

  getProject(id) {
    const projects = this.getAllProjects();
    return projects.find(p => p.id === id) || null;
  }

  createProject(data = {}) {
    const projects = this.getAllProjects();
    const newProject = { ...this._getEmptyProject(), ...data, id: data.id || this.generateId() };
    projects.push(newProject);
    this._saveAllProjects(projects);
    return newProject;
  }

  updateProject(id, data) {
    const projects = this.getAllProjects();
    const index = projects.findIndex(p => p.id === id);
    if (index === -1) return null;
    
    projects[index] = {
      ...projects[index],
      ...data,
      updatedAt: new Date().toISOString()
    };
    this._saveAllProjects(projects);
    return projects[index];
  }

  deleteProject(id) {
    let projects = this.getAllProjects();
    projects = projects.filter(p => p.id !== id);
    this._saveAllProjects(projects);
    if (this.autoSaveIntervals[id]) {
      clearInterval(this.autoSaveIntervals[id]);
      delete this.autoSaveIntervals[id];
    }
  }

  duplicateProject(id) {
    const project = this.getProject(id);
    if (!project) return null;
    const duplicated = {
      ...project,
      id: this.generateId(),
      title: `${project.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      versions: []
    };
    const projects = this.getAllProjects();
    projects.push(duplicated);
    this._saveAllProjects(projects);
    return duplicated;
  }

  startAutoSave(id, getStateFn, intervalMs = 3000) {
    if (this.autoSaveIntervals[id]) {
      clearInterval(this.autoSaveIntervals[id]);
    }
    this.autoSaveIntervals[id] = setInterval(() => {
      const state = getStateFn();
      if (state) {
        this.updateProject(id, state);
      }
    }, intervalMs);
  }

  stopAutoSave(id) {
    if (this.autoSaveIntervals[id]) {
      clearInterval(this.autoSaveIntervals[id]);
      delete this.autoSaveIntervals[id];
    }
  }

  saveVersion(id, state) {
    const project = this.getProject(id);
    if (!project) return;
    const versions = project.versions || [];
    versions.push({
      timestamp: new Date().toISOString(),
      state: JSON.parse(JSON.stringify(state))
    });
    this.updateProject(id, { versions });
  }

  getVersions(id) {
    const project = this.getProject(id);
    return project ? (project.versions || []) : [];
  }

  restoreVersion(id, versionIndex) {
    const project = this.getProject(id);
    if (!project || !project.versions || !project.versions[versionIndex]) return null;
    const stateToRestore = project.versions[versionIndex].state;
    return this.updateProject(id, stateToRestore);
  }

  exportProject(id) {
    const project = this.getProject(id);
    if (!project) return null;
    return this.serializeProject(project);
  }

  importProject(jsonStr) {
    const project = this.deserializeProject(jsonStr);
    if (project) {
      project.id = this.generateId();
      project.createdAt = new Date().toISOString();
      project.updatedAt = new Date().toISOString();
      const projects = this.getAllProjects();
      projects.push(project);
      this._saveAllProjects(projects);
      return project;
    }
    return null;
  }

  serializeProject(project) {
    return JSON.stringify(project);
  }

  deserializeProject(jsonStr) {
    try {
      return JSON.parse(jsonStr);
    } catch (e) {
      console.error('Failed to parse project JSON', e);
      return null;
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ProjectStore };
} else if (typeof window !== 'undefined') {
  window.ProjectStore = ProjectStore;
}
