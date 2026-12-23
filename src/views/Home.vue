<script setup lang="ts">
import {ref,onMounted} from 'vue'
import api from '../services/api'
interface Product {
    id:number
    title:string
    description:string
    price:number
    thumbnail:string
    category:string
    rating:number
}
const products = ref<Product[]>([])
const loading=ref(false)
const detailsDialog=ref(false)
const addDialog=ref(false)
const selectedProduct=ref<Product |null>(null)
const newProduct=ref({title:'',description:'', price:0,category:'beauty',thumbnail:'https://placehold.co/300x200'})

const getProducts=async()=>{
    try{
        loading.value=true
        const response=await api.get('/products?limit=0')
        products.value=response.data.products
    }
    catch(error){
        console.log('Error fetching products',error)
    }
    finally{
        loading.value=false
    }
}
const showDetails=(product: Product)=>{
    selectedProduct.value=product
    detailsDialog.value=true
}
const addPrdouct=async()=>{
    try{
        const response=await api.post('/products/add',newProduct.value)
        products.value.unshift(response.data)
        addDialog.value=false
        newProduct.value={
            title:'',
            description:'',
            price:0,
            category:'beauty',
            thumbnail:'https://placehold.co/300x200'

        }
    }
    catch(error){
        console.log('Error adding product',error)
    }
}
onMounted(()=>{
    getProducts()
})
</script>
<template>
    <v-app>
        <v-container class="py-8">
            <v-row align="center" class="mb-6">
                <v-col>
                    <h1 class="text-h4 font-weight-bold">Product Dashboard</h1>
                    <p class="text-grey">Explore our product</p>
                </v-col>
                <v-col cols="auto">
                    <v-btn color="primary" 
                    prepend-icon="mdi-plus"
                    @click="addDialog=true">
                Add Product
            </v-btn>
                </v-col>
            </v-row>
<div v-if="loading"
class="text-center pa-10">
<v-progress-circular indeterminate color="primary"/>
</div>
<v-row v-else>
    <v-col
    v-for="product in products"
    :key="product.id"
    cols="12"
    sm="6"
    md="4"
    lg="3"
    >
<v-card
class="h-100" elevation="3" @click="showDetails(product)">
<v-img :src="product.thumbnail" height="190" cover/>
<v-card-title>{{ product.title }}</v-card-title>
<v-card-text> <div class="text-grey">{{ product.category }}</div>
<h3 class="text-primary mt-2"> ${{ product.price }}</h3>
<v-rating :model-value="product.rating||0"
readonly density="compact" size="small"/>
</v-card-text>
<v-card-actions>
    <v-btn color="primary" variant="text">View Details</v-btn>
</v-card-actions>
</v-card>
</v-col>
</v-row>
<v-dialog v-model="detailsDialog" max-width="600">

    <v-card v-if="selectedProduct">
        <v-img :src="selectedProduct.thumbnail" height="250" cover/>
        <v-card-title class="text-h5">{{ selectedProduct.title }}</v-card-title>
        <v-card-text>

            <p>{{ selectedProduct.description }}</p>
            <h2 class="text-primary mt-4">${{ selectedProduct.price }}</h2>
            <p class="mt-2">Category: {{ selectedProduct.category}}</p>
            <p> Rating:{{ selectedProduct.rating || 'New product' }}</p>
        </v-card-text>
        <v-card-actions>
            <v-spacer/>
            <v-btn color="primary" @click="detailsDialog=false">Close</v-btn>

        </v-card-actions>

    </v-card>
</v-dialog>
<v-dialog v-model="addDialog" max-width="500">
    <v-card>
        <v-card-title>
            Add New Product
        </v-card-title>
        <v-card-text>
            <v-text-field v-model="newProduct.title" label="Product Name" variant="outlined"/>
            <v-textarea v-model="newProduct.description" label="Description" variant="outlined"/>
            <v-text-field
  v-model.number="newProduct.price"
  label="Price"
  type="number"
  variant="outlined"
/>
            <v-text-field v-model="newProduct.category" label="Category" variant="outlined"/>
        </v-card-text>
        <v-card-actions>
            <v-spacer/>
            <v-btn @click="addDialog=false">Cancel</v-btn>
                <v-btn
  color="primary"
  @click="addPrdouct"
  :disabled="!newProduct.title || newProduct.price <= 0"
>
  Add Product
</v-btn>
            
        </v-card-actions>
    </v-card>
</v-dialog>
        </v-container>
    </v-app>
</template>