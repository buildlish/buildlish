export const blogcategoryViews = [
  {
    id: 'blogcategory.list', name: 'BlogCategorys', model: 'BlogCategory', type: 'list', module: 'blog', is_default: true,
    definition: {
      id: 'blogcategory.list', name: 'BlogCategorys', type: 'list', model: 'BlogCategory',
      fields: {
        name: {"type":"string","string":"Name"},
        slug: {"type":"slug","string":"Slug"},
        color: {"type":"color","string":"Color"},
        icon: {"type":"string","string":"Icon"},
        isActive: {"type":"boolean","string":"Is Active","widget":"boolean"},
        sortOrder: {"type":"integer","string":"Sort Order"},
      },
      search: true, create: true, edit: true, delete: true, export: true,
      orderBy: ["-createdAt"], limit: 20,
    }
  },
  {
    id: 'blogcategory.form', name: 'BlogCategory', model: 'BlogCategory', type: 'form', module: 'blog', is_default: true,
    definition: {
      id: 'blogcategory.form', name: 'BlogCategory', type: 'form', model: 'BlogCategory', edit: true,
      fields: {
        name: {"type":"string","string":"Name","required":true},
        slug: {"type":"slug","string":"Slug","required":true},
        description: {"type":"text","string":"Description"},
        color: {"type":"color","string":"Color"},
        icon: {"type":"string","string":"Icon"},
        isActive: {"type":"boolean","string":"Is Active","widget":"boolean"},
        sortOrder: {"type":"integer","string":"Sort Order"},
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
                                                      "description",
                                                      "color",
                                                      "icon",
                                                      "isActive",
                                                      "sortOrder"
                                              ]
                                      }
                              ]
                      }
              ]
      },
    }
  },
]
