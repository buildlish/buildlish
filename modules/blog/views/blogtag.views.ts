export const blogtagViews = [
  {
    id: 'blogtag.list', name: 'BlogTags', model: 'BlogTag', type: 'list', module: 'blog', is_default: true,
    definition: {
      id: 'blogtag.list', name: 'BlogTags', type: 'list', model: 'BlogTag',
      fields: {
        name: {"type":"string","string":"Name"},
        slug: {"type":"slug","string":"Slug"},
        color: {"type":"color","string":"Color"},
        isActive: {"type":"boolean","string":"Is Active","widget":"boolean"},
      },
      search: true, create: true, edit: true, delete: true, export: true,
      orderBy: ["-createdAt"], limit: 20,
    }
  },
  {
    id: 'blogtag.form', name: 'BlogTag', model: 'BlogTag', type: 'form', module: 'blog', is_default: true,
    definition: {
      id: 'blogtag.form', name: 'BlogTag', type: 'form', model: 'BlogTag', edit: true,
      fields: {
        name: {"type":"string","string":"Name","required":true},
        slug: {"type":"slug","string":"Slug","required":true},
        color: {"type":"color","string":"Color"},
        isActive: {"type":"boolean","string":"Is Active","widget":"boolean"},
      },
      layout: {
              "header": [
                      {
                              "columns": 2,
                              "fields": [
                                      "name",
                                      "slug"
                              ]
                      }
              ],
              "tabs": [
                      {
                              "name": "Details",
                              "groups": [
                                      {
                                              "string": "Information",
                                              "columns": 2,
                                              "fields": [
                                                      "color",
                                                      "isActive"
                                              ]
                                      }
                              ]
                      }
              ]
      },
    }
  },
]
