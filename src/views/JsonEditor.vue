<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as monaco from 'monaco-editor'
import { parseTree } from 'jsonc-parser'
import type { Node } from 'jsonc-parser'

// Monaco editor container
const editorContainer = ref<HTMLElement | null>(null)

// Monaco editor instance
let editor: monaco.editor.IStandaloneCodeEditor | null = null

// Feature states
const isReadOnly = ref(false)
const isWordWrap = ref(true)
const showLineNumbers = ref(true)

// Status message
const statusMessage = ref('')

// Structure panel data
interface StructureItem {
  id: number
  name: string
  type: string
  depth: number
  offset: number
}

const structureItems = ref<StructureItem[]>([])

// Initial JSON
const jsonData = {
  name: 'Vikram',
  role: 'Intern',
  skills: ['Vue', 'TypeScript', 'Monaco Editor'],
  active: true,
  address: {
    city: 'Hyderabad',
    country: 'India',
  },
}

// -----------------------------
// 1. FIND
// -----------------------------
const findText = () => {
  if (!editor) return

  editor.focus()
  editor.trigger('keyboard', 'actions.find', null)
}
// CLOSE FIND
const closeFind = () => {
  if (!editor) return

  editor.trigger('toolbar', 'closeFindWidget', null)
}
// -----------------------------
// 2. COLLAPSE ALL
// -----------------------------
const collapseAll = () => {
  editor?.trigger('toolbar', 'editor.foldAll', null)
}

// -----------------------------
// 3. EXPAND ALL
// -----------------------------
const expandAll = () => {
  editor?.trigger('toolbar', 'editor.unfoldAll', null)
}

// -----------------------------
// 4. WRAP LINES
// -----------------------------
const toggleWordWrap = () => {
  isWordWrap.value = !isWordWrap.value

  editor?.updateOptions({
    wordWrap: isWordWrap.value ? 'on' : 'off',
  })
}

// -----------------------------
// 5. COPY JSON
// -----------------------------
const copyJson = async () => {
  if (!editor) return

  try {
    await navigator.clipboard.writeText(editor.getValue())
    statusMessage.value = 'JSON copied successfully'
  } catch {
    statusMessage.value = 'Unable to copy JSON'
  }
}

// -----------------------------
// 6. DOWNLOAD JSON
// -----------------------------
const downloadJson = () => {
  if (!editor) return

  const content = editor.getValue()

  const blob = new Blob([content], {
    type: 'application/json',
  })

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = 'data.json'

  document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(url)
}

// -----------------------------
// 7. FORMAT JSON
// -----------------------------
const formatJson = async () => {
  if (!editor || isReadOnly.value) return

  try {
    // Validate JSON before formatting
    JSON.parse(editor.getValue())

    await editor
      .getAction('editor.action.formatDocument')
      ?.run()

    statusMessage.value = 'JSON formatted successfully'
  } catch {
    statusMessage.value = 'Invalid JSON. Please check the syntax.'
  }
}

// -----------------------------
// 8. READ ONLY MODE
// -----------------------------
const toggleReadOnly = () => {
  isReadOnly.value = !isReadOnly.value

  editor?.updateOptions({
    readOnly: isReadOnly.value,
  })
}

// -----------------------------
// 9. LINE NUMBERS
// -----------------------------
const toggleLineNumbers = () => {
  showLineNumbers.value = !showLineNumbers.value

  editor?.updateOptions({
    lineNumbers: showLineNumbers.value ? 'on' : 'off',
  })
}

// -----------------------------
// 10. BUILD STRUCTURE PANEL
// -----------------------------
const updateStructure = () => {
  if (!editor) return

  const content = editor.getValue()
  const errors: { error: number; offset: number; length: number }[] = []

  const root = parseTree(content, errors, {
    allowTrailingComma: false,
    disallowComments: true,
  })

  if (!root || errors.length > 0) {
    structureItems.value = []
    return
  }

  const items: StructureItem[] = []

  const getType = (node: Node): string => {
    if (node.type === 'object') {
      return `${node.children?.length ?? 0} keys`
    }

    if (node.type === 'array') {
      return `${node.children?.length ?? 0} items`
    }

    return node.type
  }

  const visit = (node: Node, depth: number) => {
    if (node.type === 'object') {
      for (const property of node.children ?? []) {
        const keyNode = property.children?.[0]
        const valueNode = property.children?.[1]

        if (!keyNode || !valueNode) continue

        items.push({
          id: items.length,
          name: String(keyNode.value),
          type: getType(valueNode),
          depth,
          offset: keyNode.offset,
        })

        if (
          valueNode.type === 'object' ||
          valueNode.type === 'array'
        ) {
          visit(valueNode, depth + 1)
        }
      }
    }

    if (node.type === 'array') {
      node.children?.forEach((child, index) => {
        items.push({
          id: items.length,
          name: `[${index}]`,
          type: getType(child),
          depth,
          offset: child.offset,
        })

        if (
          child.type === 'object' ||
          child.type === 'array'
        ) {
          visit(child, depth + 1)
        }
      })
    }
  }

  visit(root, 0)

  structureItems.value = items
}

// -----------------------------
// 11. CLICK TO JUMP
// -----------------------------
const jumpToProperty = (item: StructureItem) => {
  if (!editor) return

  const model = editor.getModel()
  if (!model) return

  const position = model.getPositionAt(item.offset)

  editor.revealPositionInCenter(position)
  editor.setPosition(position)
  editor.focus()
}

// -----------------------------
// INITIALIZE MONACO EDITOR
// -----------------------------
onMounted(() => {
  if (!editorContainer.value) return

  editor = monaco.editor.create(editorContainer.value, {
    value: JSON.stringify(jsonData, null, 2),
    language: 'json',
    theme: 'vs-dark',
    automaticLayout: true,
    find: {
  addExtraSpaceOnTop: false,
  autoFindInSelection: 'multiline',
  seedSearchStringFromSelection: 'selection',
},

    minimap: {
      enabled: false,
    },

    lineNumbers: 'on',
    wordWrap: 'on',
    readOnly: false,

    folding: true,
    scrollBeyondLastLine: false,
    fontSize: 14,
  })

  // Build initial structure
  updateStructure()

  // Update structure when JSON changes
  editor.onDidChangeModelContent(() => {
    updateStructure()
  })
})

// -----------------------------
// CLEANUP
// -----------------------------
onBeforeUnmount(() => {
  editor?.dispose()
  editor = null
})
</script>
<template>
  <v-container fluid class="pa-4">

    <!-- Page Header -->
    <v-row>
      <v-col cols="12">
        <v-card elevation="2">

          <v-card-title class="text-h5">
            Monaco JSON Editor
          </v-card-title>

          <v-card-subtitle>
            View, edit, format and explore JSON data
          </v-card-subtitle>

          <v-divider class="mt-3" />

          <!-- Toolbar -->
          <v-toolbar
            color="transparent"
            density="comfortable"
            class="px-3"
          >
            <div class="d-flex flex-wrap ga-2 py-2">

              <!-- Find -->
              <v-btn
                color="primary"
                variant="tonal"
                @click="findText"
              >
                Find
              </v-btn>
              <!-- Close Find -->
<v-btn
  color="error"
  variant="tonal"
  @click="closeFind"
>
  Close Find
</v-btn>

              <!-- Collapse -->
              <v-btn
                variant="outlined"
                @click="collapseAll"
              >
                Collapse All
              </v-btn>

              <!-- Expand -->
              <v-btn
                variant="outlined"
                @click="expandAll"
              >
                Expand All
              </v-btn>

              <!-- Word Wrap -->
              <v-btn
                :color="isWordWrap ? 'primary' : 'default'"
                variant="tonal"
                @click="toggleWordWrap"
              >
                {{ isWordWrap ? 'Wrap On' : 'Wrap Off' }}
              </v-btn>

              <!-- Copy -->
              <v-btn
                color="info"
                variant="tonal"
                @click="copyJson"
              >
                Copy
              </v-btn>

              <!-- Download -->
              <v-btn
                color="success"
                variant="tonal"
                @click="downloadJson"
              >
                Download
              </v-btn>

              <!-- Format -->
              <v-btn
                color="primary"
                variant="flat"
                :disabled="isReadOnly"
                @click="formatJson"
              >
                Format JSON
              </v-btn>

              <!-- Read Only -->
              <v-btn
                :color="isReadOnly ? 'warning' : 'default'"
                variant="tonal"
                @click="toggleReadOnly"
              >
                {{ isReadOnly ? 'Enable Editing' : 'Read Only' }}
              </v-btn>

              <!-- Line Numbers -->
              <v-btn
                variant="outlined"
                @click="toggleLineNumbers"
              >
                {{ showLineNumbers ? 'Hide Lines' : 'Show Lines' }}
              </v-btn>

            </div>
          </v-toolbar>

        </v-card>
      </v-col>
    </v-row>

    <!-- Status Message -->
    <v-row v-if="statusMessage">
      <v-col cols="12">
        <v-alert
          type="info"
          variant="tonal"
          closable
          @click:close="statusMessage = ''"
        >
          {{ statusMessage }}
        </v-alert>
      </v-col>
    </v-row>

    <!-- Main Content -->
    <v-row>

      <!-- Monaco Editor -->
      <v-col
        cols="12"
        md="8"
        lg="9"
      >
        <v-card elevation="3">

          <v-card-title class="d-flex align-center">
            JSON Editor

            <v-spacer />

            <v-chip
              color="success"
              size="small"
              variant="tonal"
            >
              JSON
            </v-chip>
          </v-card-title>

          <v-divider />

          <v-card-text class="pa-2">
            <div
              ref="editorContainer"
              class="json-editor"
            ></div>
          </v-card-text>

        </v-card>
      </v-col>

      <!-- Structure Panel -->
      <v-col
        cols="12"
        md="4"
        lg="3"
      >
        <v-card
          elevation="3"
          height="100%"
        >

          <v-card-title class="d-flex align-center">
            Structure

            <v-spacer />

            <v-chip
              size="x-small"
              variant="outlined"
            >
              {{ structureItems.length }} items
            </v-chip>
          </v-card-title>

          <v-card-subtitle>
            Click a property to jump
          </v-card-subtitle>

          <v-divider class="mt-3" />

          <v-card-text class="pa-2">

            <v-list
              density="compact"
              class="structure-list"
            >

              <v-list-item
                v-for="item in structureItems"
                :key="item.id"
                :style="{
                  paddingLeft: `${8 + item.depth * 16}px`
                }"
                @click="jumpToProperty(item)"
              >
                <v-list-item-title>
                  {{ item.name }}
                </v-list-item-title>

                <template #append>
                  <v-chip
                    size="x-small"
                    variant="text"
                    color="grey"
                  >
                    {{ item.type }}
                  </v-chip>
                </template>

              </v-list-item>

              <!-- Empty Structure -->
              <v-alert
                v-if="structureItems.length === 0"
                type="warning"
                variant="tonal"
                density="compact"
              >
                No valid JSON structure
              </v-alert>

            </v-list>

          </v-card-text>

        </v-card>
      </v-col>

    </v-row>

  </v-container>
</template>
<style scoped>
.json-editor {
  width: 100%;
  height: 600px;
  min-height: 400px;
  border-radius: 4px;
  overflow: hidden;
}

.structure-list {
  max-height: 550px;
  overflow-y: auto;
}

.structure-list :deep(.v-list-item) {
  cursor: pointer;
  border-radius: 6px;
}

.structure-list :deep(.v-list-item:hover) {
  background-color: rgba(128, 128, 128, 0.12);
}
</style>