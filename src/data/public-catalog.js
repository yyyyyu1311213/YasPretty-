import { products } from './products.js'
import { publicCatalog } from './product-policy.js'
export const publicProducts = publicCatalog(products)
