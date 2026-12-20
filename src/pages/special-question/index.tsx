import { getDefaultLayout } from '@/components/layout/default-layout';
import SpecialQuestionList from '@/components/page/special-question/SpecialQuestionList';

function SpecialQuestionPage() {
  return <SpecialQuestionList />;
}

SpecialQuestionPage.getLayout = getDefaultLayout;
SpecialQuestionPage.pageHeader = {
  title: '스페셜 질문',
  description:
    '사진·음성·투표처럼 답하는 방식이 다른 질문을 만들고 공개합니다. 앱에는 공개한 질문만 순서대로 나오고, 공간에서 한 명이 열면 공간 전체에 열립니다.',
};

export default SpecialQuestionPage;
