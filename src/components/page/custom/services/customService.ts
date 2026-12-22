import { uploadSingleFile } from '@/client/assets';
import { createCustomTemplate, updateCustomTemplate } from '@/client/custom';
import { Locale, LocaleWord } from '@/client/types';
import { saveTranslations } from '@/components/shared/locale/translation-key';
import { Translations } from '@/lib/locale-key';
import { toCustomApiPetType } from '../constants';
import { AnimationFileState, CustomFormData } from '../types';
import { getCustomAnimationFileError } from './animation-file-guard';

export interface SaveCustomParams {
  formData: CustomFormData;
  /** 손댄 언어만. */
  translations: Partial<Translations>;
  /** 키에 이미 있는 번역. undefined 면 번역을 건드리지 않는다(불러오기 실패). */
  existingTranslations: Partial<Record<Locale, LocaleWord>> | undefined;
  fileState: AnimationFileState;
  focusedId?: number;
}

/** 템플릿을 저장한 뒤 번역을 저장한다. 저장하지 못한 언어를 돌려준다. */
export const saveCustomTemplate = async ({
  formData,
  translations,
  existingTranslations,
  fileState,
  focusedId,
}: SaveCustomParams): Promise<Locale[]> => {
  if (!formData.image) {
    throw new Error('썸네일 이미지가 필요합니다.');
  }

  const fileError = getCustomAnimationFileError({
    isEditMode: !!focusedId,
    isReplacePending: fileState.isReplacePending,
    hasUploadedFile: !!fileState.uploadFile,
  });

  if (fileError) {
    throw new Error(fileError);
  }

  let fileUrl = fileState.existingFileUrl;

  // 새 파일이 업로드된 경우에만 파일 업로드
  if (fileState.uploadFile) {
    fileUrl = await uploadSingleFile(fileState.uploadFile);
  }

  const templateData = {
    imgId: formData.image.id,
    name: formData.name,
    fileKey: formData.fileKey,
    fileUrl,
    petLevel: formData.petLevel,
    petType: toCustomApiPetType(formData.petType),
    isActive: formData.isActive,
    isPaid: formData.isPremium,
    price: formData.price,
    type: formData.type,
    order: 0,
  };

  if (focusedId) {
    await updateCustomTemplate({
      id: focusedId,
      ...templateData,
    });
  } else {
    await createCustomTemplate(templateData);
  }

  if (!existingTranslations) return [];
  return saveTranslations(formData.fileKey, translations, existingTranslations);
};
