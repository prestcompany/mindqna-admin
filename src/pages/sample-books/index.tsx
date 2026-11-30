import { getDefaultLayout } from '@/components/layout/default-layout';
import SampleBookList from '@/components/page/sample-books/SampleBookList';

function SampleBooksPage() {
  return <SampleBookList />;
}

SampleBooksPage.getLayout = getDefaultLayout;
SampleBooksPage.pageHeader = {
  title: '샘플 책',
  description: '앱의 실물책 샘플 미리보기 목록입니다. 숨긴 책도 보이며, 앱에는 노출된 책만 이 순서로 나옵니다.',
};

export default SampleBooksPage;
