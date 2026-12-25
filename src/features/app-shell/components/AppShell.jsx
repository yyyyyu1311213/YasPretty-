import { ChevronRight } from 'lucide-react'
import { imageRightsContactUrl, productImageNotice } from '../../../data/product-image-sources'
import TopHeader from './TopHeader'
import SiteBackdrop from './SiteBackdrop'

// App supplies the page, opening and domain overlay without adding DOM wrappers.
export default function AppShell({ opening, activeView, favoriteCount, mobileMenuOpen, onNavigate, onMobileMenu, children, overlay }) {
  return (
    <div className="app-shell">
      <SiteBackdrop />
      {opening}
      <TopHeader
        activeView={activeView}
        favoriteCount={favoriteCount}
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={onNavigate}
        onMobileMenu={onMobileMenu}
      />

      <main>{children}</main>

      <Footer isHome={activeView === 'home'} />
      {overlay}
    </div>
  )
}

function Footer({ isHome }) {
  return <footer className={`site-footer${isHome ? ' site-footer--home' : ''}`}><div><img className="footer-wordmark-image" src={`/assets/logo/yaspretty-wordmark-${isHome ? 'light' : 'dark'}.svg`} alt="YasPretty" /></div>
    <section className="footer-information">
      <p>{productImageNotice} 产品信息与编辑评价仍需结合详情页来源状态判断。</p>
      <details>
        <summary>隐私、删除与第三方服务</summary>
        <p>普通对话和自述资料保存在本机。进入小Y点“重新开始”清除对话与任务。在“本机记忆与反馈”中可另行暂停或删除逐项确认的记忆，每项最多使用 30 天。共享设备使用后请清理本站数据。</p>
        <p>小Y向本站发送本次请求。启用在线服务后，相关文字或检索词可能交由智谱处理，天气查询会使用 Open-Meteo。请勿输入个人联系方式。方案可在本站进程内临时保留最多 30 分钟。本机删除无法撤回已经发往第三方的请求。</p>
        <p>无需照片也能创建方案。视觉功能开放时，MediaPipe 在浏览器内分析，PRNet 另需同意临时发送照片到本站。离开分析页或删除照片可清除预览。将特征带给小Y后，可在小Y清除摘要。</p>
        <p>部分网络图片的再利用授权待核验。联系删除会打开 GitHub 公开议题，需登录，请勿填写个人资料或上传私人照片。</p>
      </details>
    </section>
    <a className="source-contact-link" href={imageRightsContactUrl} target="_blank" rel="noreferrer">权利人联系删除 <ChevronRight size={15} /></a></footer>
}
