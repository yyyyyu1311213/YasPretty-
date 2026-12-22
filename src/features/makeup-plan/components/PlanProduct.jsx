import { ChevronRight } from 'lucide-react'
import { eligible } from '../../../data/product-policy'
import { publicProductText } from '../../../data/product-public-text'
import { publicProducts as products } from '../../../data/products'

export default function PlanProduct({ id, onOpenProduct }) {
  const product = products.find((item) => item.id === id)
  if (!product) return null
  if (!eligible(product,'plan')) return <span>该商品已暂停推荐</span>
  return (
    <button type="button" className="makeup-plan-product" onClick={() => onOpenProduct(product)}>
      <span><b>{product.brand}</b>{product.name}</span>
      <small>{product.category} · {product.finish === '待核验' ? '妆效未单独列示' : publicProductText(product.finish, '妆效未单独列示')} · {product.price == null ? '价格暂无' : `参考价 ${product.price} 元`}</small>
      <ChevronRight size={15} />
    </button>
  )
}
