export const webmediaViews = [
  {
    id: 'webmedia.list', name: 'Media', model: 'WebMedia', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webmedia.list', name: 'Media', type: 'list', model: 'WebMedia',
      fields: {
        name: { type: 'string', string: 'Name' },
        fileName: { type: 'string', string: 'File Name' },
        fileType: { type: 'selection', string: 'Type', selection: [['image','Image'],['video','Video'],['document','Document'],['audio','Audio'],['other','Other']] },
        mimeType: { type: 'string', string: 'MIME Type' },
        fileSize: { type: 'integer', string: 'Size (bytes)' },
        folder: { type: 'string', string: 'Folder' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'images', name: 'Images', domain: [['fileType','=','image']] },
        { id: 'videos', name: 'Videos', domain: [['fileType','=','video']] },
        { id: 'documents', name: 'Documents', domain: [['fileType','=','document']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'webmedia.form', name: 'Media File', model: 'WebMedia', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webmedia.form', name: 'Media File', type: 'form', model: 'WebMedia', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        fileName: { type: 'string', string: 'File Name', required: true },
        fileUrl: { type: 'string', string: 'File URL', required: true },
        fileType: { type: 'selection', string: 'File Type', selection: [['image','Image'],['video','Video'],['document','Document'],['audio','Audio'],['other','Other']] },
        mimeType: { type: 'string', string: 'MIME Type' },
        fileSize: { type: 'integer', string: 'File Size (bytes)' },
        altText: { type: 'string', string: 'Alt Text' },
        width: { type: 'integer', string: 'Width (px)' },
        height: { type: 'integer', string: 'Height (px)' },
        folder: { type: 'string', string: 'Folder' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'fileName', 'fileType', 'folder'] }
        ],
        tabs: [
          { name: 'File', groups: [
            { string: 'File Details', columns: 2, fields: ['fileUrl', 'mimeType', 'fileSize'] },
            { string: 'Image Properties', columns: 2, fields: ['width', 'height', 'altText'] },
          ]},
          { name: 'Settings', groups: [
            { columns: 2, fields: ['companyId'] },
          ]},
        ],
      },
    }
  },
]
