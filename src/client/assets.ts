import client from './@base';
import { GetAssetsResult, ImgItem } from './types';

export async function getAssets(cursor: number) {
  const res = await client.get<GetAssetsResult>('/assets', { params: { cursor } });

  return res.data;
}

export async function getAsset(id: number) {
  const res = await client.get<ImgItem>(`/assets/${id}`);

  return res.data;
}

export async function uploadAssets(imges: File[]) {
  const formdata = new FormData();

  for (const image of imges) {
    // 한글 파일명을 영어/숫자로 변환
    const fileExtension = image.name.split('.').pop();
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 8);
    const sanitizedName = `img_${randomString}.${fileExtension}`;

    // 새 파일명으로 파일 생성
    const renamedFile = new File([image], sanitizedName, { type: image.type });

    formdata.append('images', renamedFile);
  }

  const res = await client.post<GetAssetsResult>('/assets', formdata);

  return res.data;
}

export async function uploadSingleFile(file: File) {
  const formdata = new FormData();

  // 한글 파일명을 영어/숫자로 변환
  const fileExtension = file.name.split('.').pop();
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 8);
  const sanitizedName = `file_${randomString}.${fileExtension}`;

  // 새 파일명으로 파일 생성
  const renamedFile = new File([file], sanitizedName, { type: file.type });

  formdata.append('file', renamedFile);

  const res = await client.post('/file-upload', formdata);

  return res.data;
}

/**
 * 브라우저에서 S3 로 바로 올리고 공개 주소를 돌려준다. 서버를 거치는 uploadSingleFile 은 운영 nginx 본문 한도(1MB)에 걸린다.
 * contentType 은 서버 허용 목록(application/json, image/png·jpeg·webp·gif) 안이어야 한다. 서명에 들어가므로 PUT 도 같은 값으로 보낸다.
 */
export async function uploadViaPresign(file: File, contentType: string): Promise<string> {
  const res = await client.post<{ uploadUrl: string; fileUrl: string }>('/file-upload/presign', { contentType });
  const { uploadUrl, fileUrl } = res.data;

  // axios 인스턴스는 Authorization 을 붙이고, S3 는 서명 URL 에 다른 인증이 같이 오면 거절한다. 그래서 fetch 로 보낸다.
  let put: Response;
  try {
    put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
  } catch {
    // 응답을 못 읽는 실패는 대개 CORS 거절이다(preflight 403 도 이렇게 보인다).
    throw new Error('S3 에 올리지 못했습니다. 버킷 CORS 에 이 어드민 주소가 없을 가능성이 큽니다.');
  }
  if (!put.ok) {
    throw new Error(`S3 에 올리지 못했습니다(HTTP ${put.status}). 잠시 뒤 다시 올려 주세요.`);
  }

  return fileUrl;
}

export async function removeAsset(id: number) {
  const res = await client.delete(`/assets/${id}`);

  return res.data;
}
