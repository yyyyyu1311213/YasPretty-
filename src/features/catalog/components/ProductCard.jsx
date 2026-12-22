import { useState } from 'react'
import { ChevronRight, Heart } from 'lucide-react'
import { publicProductText } from '../../../data/product-public-text'

export default function ProductCard({ product, collection, onOpen, onFavorite, onRemoveFavorite }) {
  const status = collection[product.id]
  const editorial = product.editorialProfile
  const cardTags = editorial ? editorial.tags : product.cardTags
  const cardNote = editorial ? editorial.note : product.cardNote || product.note
  const listedShades = product.shades.filter((shade) => shade.verificationStatus === 'verified_parameter_screenshot')
  const shadeLineItems = listedShades.length ? listedShades : product.shades
  const hasReviewedCommerceFacts = product.id.startsWith('catalog-')
  const [imageFailed, setImageFailed] = useState(false)
  const showShadeSwatch = !['粉底液', '气垫', '遮瑕'].includes(product.category)
  return (
    <article className="product-card" data-product-id={product.id} data-editorial={editorial ? 'true' : undefined}>
      <button className="product-photo" onClick={() => onOpen(product)} aria-label={`查看 ${product.brand} ${product.name} 详情`}>{!product.image || imageFailed ? <span className="product-photo-fallback">图片加载失败，请重试</span> : <img src={product.image} alt={`${product.brand} ${product.name} 产品图`} onError={() => setImageFailed(true)} loading="lazy" />}<span className="category-stamp">{product.category}</span></button>
      <div className="product-card-body">
        <div className="product-card-top"><p className="product-brand">{product.brand}</p><button className={status ? 'favorite-button saved' : 'favorite-button'} aria-label={status ? '取消收藏' : '收藏'} title={status ? '取消收藏' : '收藏'} onClick={() => status ? onRemoveFavorite(product.id) : onFavorite(product.id, '想买')}><Heart size={18} fill={status ? 'currentColor' : 'none'} /></button></div>
        <button className="product-name" onClick={() => onOpen(product)}>{product.name}</button>
        <p className="shade-line">{!listedShades.length && editorial ? publicProductText(editorial.shadeText, '未单独列示') : <>{showShadeSwatch && <span className="shade-dot" style={product.shades[0]?.swatchColor ? { backgroundColor: product.shades[0].swatchColor } : { backgroundColor: 'transparent' }} />} 颜色/色号 {publicProductText(shadeLineItems.slice(0, 2).map((shade) => shade.name).join(' / '), '未单独列示')}</>}</p>
        {cardTags ? <div className="tag-row">{cardTags.map((tag) => <span key={tag}>{publicProductText(tag)}</span>)}</div> : <div className="tag-row"><span>{publicProductText(product.skins[0], '按品类用途使用')}</span><span>{product.finish && product.finish !== '待核验' ? publicProductText(product.finish) : '妆效未单独列示'}</span>{product.coverage && <span>{product.coverage === '待核验' ? '遮瑕资料未单独列示' : `${publicProductText(product.coverage)}遮瑕`}</span>}{product.wear ? <span>{product.wear}h+</span> : <span>{hasReviewedCommerceFacts ? '资料范围见档案' : '官网资料'}</span>}</div>}
        <p className="product-note">“{publicProductText(cardNote)}”</p>
        <div className="rating-row"><button style={{ marginLeft: 'auto' }} onClick={() => onOpen(product)}>查看详情 <ChevronRight size={15} /></button></div>
      </div>
    </article>
  )
}
