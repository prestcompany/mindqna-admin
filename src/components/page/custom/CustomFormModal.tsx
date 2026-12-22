import { DefinitionRow, PanelBand } from '@/components/shared/ui/definition-row';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { AssetsPickerButton, AssetsPickerPanel } from '../assets/AssetsPicker';
import AnimationFileUploader from './components/AnimationFileUploader';
import { customPetTypeSchema, PetCustomTypeOptions, petTypeOptions, premiumOptions, toCustomFormPetType } from './constants';
import { useAnimationFile } from './hooks/useAnimationFile';
import { useCustomForm } from './hooks/useCustomForm';
import { getCustomAnimationFileError } from './services/animation-file-guard';
import { saveCustomTemplate } from './services/customService';
import { CustomFormProps } from './types';
import {
  emptyTranslations,
  KeyStatusLine,
  LockedKey,
  newKeyProblem,
  toastFailedTranslations,
  TranslationFields,
  translationsFrom,
  useExistingTranslations,
  useNewKeyStatus,
} from '@/components/shared/locale/translation-key';
import { keyFormatProblem, type Translations } from '@/lib/locale-key';
import { toErrorMessage } from '@/lib/error-message';

const customFormSchema = z.object({
  name: z.string().min(1, '이름은 필수입니다.'),
  type: z.string().min(1, '타입은 필수입니다.'),
  petType: customPetTypeSchema,
  petLevel: z.coerce.number({ required_error: '펫 레벨은 필수입니다.' }).min(0).max(16),
  fileKey: z.string().trim().min(1, '키를 입력하거나 로티 파일을 올려 주세요.'),
  isPremium: z.string().min(1, '결제 설정은 필수입니다.'),
  price: z.coerce.number({ required_error: '가격은 필수입니다.' }).min(0),
  isActive: z.string().min(1, '활성화 설정은 필수입니다.'),
  img: z.any().optional(),
  file: z.any().optional(),
});

type CustomFormValues = z.infer<typeof customFormSchema>;

const CustomFormModal: React.FC<CustomFormProps> = ({ init, reload, close }) => {
  const [isLoading, setLoading] = useState(false);
  // A step inside this same modal, not a second overlay on top of it — picking swaps the
  // modal's body for the grid, and the form's own state isn't touched by the swap.
  const [pickingImage, setPickingImage] = useState(false);
  const [koError, setKoError] = useState<string>();

  const { formData, focusedId, hasFile, updateFormData, setFileUploaded, resetForm } = useCustomForm(init);

  const form = useForm<CustomFormValues>({
    resolver: zodResolver(customFormSchema),
    defaultValues: {
      name: '',
      type: 'buddy',
      petType: 'null',
      petLevel: 0,
      fileKey: '',
      isPremium: 'true',
      price: 0,
      isActive: 'true',
      img: undefined,
      file: undefined,
    },
  });

  useEffect(() => {
    if (init) {
      form.reset({
        name: init.name,
        type: init.type,
        petType: toCustomFormPetType(init.petType),
        petLevel: init.petLevel,
        fileKey: init.fileKey,
        isPremium: String(init.isPaid),
        price: init.price,
        isActive: String(init.isActive),
        img: init.img,
        file: 'uploaded',
      });
    } else {
      form.reset({
        name: '',
        type: 'buddy',
        petType: 'null',
        petLevel: 0,
        fileKey: '',
        isPremium: 'true',
        price: 0,
        isActive: 'true',
        img: undefined,
        file: undefined,
      });
    }
  }, [init, form]);

  // fileKey 가 곧 다국어 키다. 만들 때는 겹치는지 보고, 고칠 때는 잠그고 지금 번역을 불러온다.
  const isEdit = !!init;
  const keyValue = useWatch({ control: form.control, name: 'fileKey' }) ?? '';
  const keyStatus = useNewKeyStatus(keyValue, !isEdit);
  const saved = useExistingTranslations(init?.fileKey);
  // 손댄 언어만 따로 든다. 저장할 때도 이것만 보낸다. 보이는 값은 불러온 번역 위에 손댄 값을 얹은 것.
  const [edited, setEdited] = useState<Partial<Translations>>({});
  const translations: Translations = {
    ...(saved.existing ? translationsFrom(saved.existing) : emptyTranslations()),
    ...edited,
  };
  // 파일 이름으로 채운 키. 직접 고친 키는 파일을 바꾸거나 지워도 그대로 둔다.
  const [autoKey, setAutoKey] = useState('');

  const { fileState, loadExistingAnimation, handleFileUpload, startReplace, resetToExisting, removeFile, resetFile } =
    useAnimationFile();

  useEffect(() => {
    if (init?.fileUrl) {
      loadExistingAnimation(init.fileUrl);
    } else {
      resetFile();
    }
  }, [init?.fileUrl, loadExistingAnimation, resetFile]);

  useEffect(() => {
    const hasFileUploaded = !!(fileState.animationData || fileState.existingFileUrl);
    setFileUploaded(hasFileUploaded);
    if (hasFileUploaded) {
      form.setValue('file', 'uploaded');
    }
  }, [fileState.animationData, fileState.existingFileUrl, setFileUploaded, form]);

  const handleFileUploadWithKey = (files: any[]) => {
    handleFileUpload(files, (key) => {
      if (focusedId) return;
      const current = form.getValues('fileKey');
      if (current && current !== autoKey) return;
      setAutoKey(key);
      updateFormData({ fileKey: key });
      form.setValue('fileKey', key, { shouldValidate: true });
    });
  };

  const handleRemoveFile = () => {
    removeFile();
    form.setValue('file', undefined);
    if (!focusedId && form.getValues('fileKey') === autoKey) {
      setAutoKey('');
      updateFormData({ fileKey: '' });
      form.setValue('fileKey', '');
    }
  };

  const handleSave = async (values: CustomFormValues) => {
    if (!isEdit && !translations.ko.trim()) {
      setKoError('한국어 이름을 입력해 주세요.');
      toast.warning('한국어 이름을 입력해 주세요.');
      return;
    }
    setKoError(undefined);
    const fileError = getCustomAnimationFileError({
      isEditMode: !!focusedId,
      isReplacePending: fileState.isReplacePending,
      hasUploadedFile: !!fileState.uploadFile,
    });

    if (fileError) {
      form.setError('file', { message: fileError });
      return;
    }

    try {
      setLoading(true);

      if (!isEdit) {
        const keyProblem = await newKeyProblem(values.fileKey);
        if (keyProblem) {
          form.setError('fileKey', { message: keyProblem });
          toast.error(keyProblem);
          setLoading(false);
          return;
        }
      }

      const failed = await saveCustomTemplate({
        formData: {
          ...formData,
          name: values.name,
          type: values.type as any,
          petType: values.petType,
          petLevel: values.petLevel,
          // 고칠 때 키는 잠겨 있다. 번역이 끊기지 않게 처음 키를 그대로 보낸다.
          fileKey: init?.fileKey ?? values.fileKey.trim(),
          isPremium: values.isPremium === 'true',
          price: values.price,
          isActive: values.isActive === 'true',
        },
        translations: edited,
        // 번역을 불러오지 못했으면 덮어쓰지 않는다(undefined → 고칠 때 번역 건너뜀).
        existingTranslations: isEdit ? saved.existing : {},
        fileState,
        focusedId,
      });

      toast.success(focusedId ? '수정되었습니다' : '생성되었습니다');
      toastFailedTranslations(failed);

      setTimeout(async () => {
        try {
          await reload();
        } finally {
          resetForm();
          resetFile();
          form.reset();
          setEdited({});
          setAutoKey('');
          setLoading(false);
          close();
        }
      }, 500);
    } catch (err) {
      toast.error(toErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <>
      {pickingImage ? (
        <AssetsPickerPanel
          selectedImage={formData.image}
          onSelect={(image) => {
            updateFormData({ image });
            form.setValue('img', image);
            setPickingImage(false);
          }}
          onBack={() => setPickingImage(false)}
        />
      ) : (
        <>
          {isLoading && (
            <div className='fixed inset-0 z-50 flex items-center justify-center bg-background/80'>
              <Loader2 className='h-8 w-8 animate-spin text-primary' />
            </div>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSave)} className='flex h-full flex-col'>
              <div className='min-h-0 flex-1 overflow-y-auto'>
                <PanelBand title='기본 정보' />

                <DefinitionRow label='이름' required>
                  <FormField
                    control={form.control}
                    name='name'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            placeholder='커스텀 명을 입력하세요.'
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              updateFormData({ name: e.target.value });
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <DefinitionRow
                  label='표시 이름'
                  required
                  hint={
                    isEdit
                      ? saved.isError
                        ? undefined
                        : '바꾼 언어만 저장해요. 비운 칸은 지우지 않으니, 지우려면 다국어 메뉴에서 지워 주세요.'
                      : '앱에 보이는 이름이에요. 한국어만 필수이고, 비운 언어는 등록하지 않아요.'
                  }
                >
                  {isEdit && saved.isError ? (
                    <div className='flex items-center gap-2 text-xs text-destructive'>
                      번역을 불러오지 못했어요. 저장해도 번역은 바뀌지 않아요.
                      <Button type='button' variant='outline' size='sm' onClick={() => saved.refetch()}>
                        다시 불러오기
                      </Button>
                    </div>
                  ) : (
                    <TranslationFields
                      idPrefix='custom-name'
                      values={translations}
                      onChange={(locale, value) => {
                        setEdited((prev) => ({ ...prev, [locale]: value }));
                        if (locale === 'ko' && value.trim()) setKoError(undefined);
                      }}
                      disabled={isEdit && saved.isLoading}
                      koError={koError}
                    />
                  )}
                </DefinitionRow>

                <DefinitionRow
                  label='키'
                  required
                  hint={
                    isEdit
                      ? '앱이 이 키로 이름을 찾아요. 바꾸면 번역이 끊어져서 만든 뒤에는 바꿀 수 없어요.'
                      : '로티 파일을 올리면 파일 이름으로 채워지고, 직접 고칠 수도 있어요. 영문·숫자·_ . - 로, 만든 뒤에는 바꿀 수 없어요.'
                  }
                >
                  {isEdit ? (
                    <LockedKey value={init?.fileKey ?? ''} />
                  ) : (
                    <FormField
                      control={form.control}
                      name='fileKey'
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              placeholder='예: buddy_cat_lv1'
                              autoComplete='off'
                              className='font-mono'
                              {...field}
                              onChange={(e) => {
                                field.onChange(e);
                                updateFormData({ fileKey: e.target.value });
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                          {!form.formState.errors.fileKey && (
                            <KeyStatusLine status={keyStatus} formatProblem={keyFormatProblem(keyValue.trim())} />
                          )}
                        </FormItem>
                      )}
                    />
                  )}
                </DefinitionRow>

                <DefinitionRow label='타입' required>
                  <FormField
                    control={form.control}
                    name='type'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <RadioGroup
                            value={field.value}
                            onValueChange={(v) => {
                              field.onChange(v);
                              updateFormData({ type: v as any });
                            }}
                            className='grid grid-cols-2 gap-2 sm:grid-cols-3'
                          >
                            {PetCustomTypeOptions.map((opt) => (
                              <div key={opt.value}>
                                <RadioGroupItem value={opt.value} id={`type-${opt.value}`} className='peer sr-only' />
                                <Label
                                  htmlFor={`type-${opt.value}`}
                                  className='flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground'
                                >
                                  {opt.label}
                                </Label>
                              </div>
                            ))}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <DefinitionRow label='펫 타입' required>
                  <FormField
                    control={form.control}
                    name='petType'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <RadioGroup
                            value={field.value}
                            onValueChange={(v) => {
                              field.onChange(v);
                              updateFormData({ petType: v as any });
                            }}
                            className='grid grid-cols-2 gap-2 sm:grid-cols-4'
                          >
                            {petTypeOptions.map((opt) => (
                              <div key={opt.value}>
                                <RadioGroupItem
                                  value={opt.value}
                                  id={`petType-${opt.value}`}
                                  className='peer sr-only'
                                />
                                <Label
                                  htmlFor={`petType-${opt.value}`}
                                  className='flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground'
                                >
                                  {opt.label}
                                </Label>
                              </div>
                            ))}
                          </RadioGroup>
                        </FormControl>
                        {(field.value === 'deer' || field.value === 'pig') && (
                          <p className='text-sm text-destructive'>
                            현재 타입은 선택지에서 제외되었습니다. 전체 또는 다른 타입을 선택해주세요.
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <DefinitionRow label='펫 레벨' required>
                  <FormField
                    control={form.control}
                    name='petLevel'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            type='number'
                            min={0}
                            max={16}
                            className='w-full sm:w-[220px]'
                            {...field}
                            value={field.value ?? ''}
                            onChange={(e) => {
                              const val = e.target.value ? Number(e.target.value) : 0;
                              field.onChange(val);
                              updateFormData({ petLevel: val });
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <PanelBand title='판매/노출 설정' />

                <DefinitionRow label='결제 설정' required>
                  <FormField
                    control={form.control}
                    name='isPremium'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <RadioGroup
                            value={field.value}
                            onValueChange={(v) => {
                              field.onChange(v);
                              updateFormData({ isPremium: v === 'true' });
                            }}
                            className='grid grid-cols-2 gap-2 sm:max-w-[280px]'
                          >
                            {premiumOptions.map((opt) => (
                              <div key={String(opt.value)}>
                                <RadioGroupItem
                                  value={String(opt.value)}
                                  id={`isPremium-${opt.value}`}
                                  className='peer sr-only'
                                />
                                <Label
                                  htmlFor={`isPremium-${opt.value}`}
                                  className='flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground'
                                >
                                  {opt.label}
                                </Label>
                              </div>
                            ))}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <DefinitionRow label='가격' required>
                  <FormField
                    control={form.control}
                    name='price'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            type='number'
                            min={0}
                            placeholder='금액'
                            className='w-full sm:w-[220px]'
                            {...field}
                            value={field.value ?? ''}
                            onChange={(e) => {
                              const val = e.target.value ? Number(e.target.value) : 0;
                              field.onChange(val);
                              updateFormData({ price: val });
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <DefinitionRow label='활성화' required>
                  <FormField
                    control={form.control}
                    name='isActive'
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <RadioGroup
                            value={field.value}
                            onValueChange={(v) => {
                              field.onChange(v);
                              updateFormData({ isActive: v === 'true' });
                            }}
                            className='grid grid-cols-2 gap-2 sm:max-w-[280px]'
                          >
                            <div>
                              <RadioGroupItem value='true' id='isActive-true' className='peer sr-only' />
                              <Label
                                htmlFor='isActive-true'
                                className='flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground'
                              >
                                활성화
                              </Label>
                            </div>
                            <div>
                              <RadioGroupItem value='false' id='isActive-false' className='peer sr-only' />
                              <Label
                                htmlFor='isActive-false'
                                className='flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground'
                              >
                                비활성화
                              </Label>
                            </div>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>

                <PanelBand title='미디어' />

                <DefinitionRow label='썸네일' required>
                  <FormField
                    control={form.control}
                    name='img'
                    render={() => (
                      <FormItem>
                        <FormControl>
                          <AssetsPickerButton onOpen={() => setPickingImage(true)} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {formData.image && (
                    <div>
                      <div className='relative inline-flex h-[200px] w-[200px] items-center justify-center rounded-md border border-dashed border-border bg-transparent p-2'>
                        <img src={formData.image.uri} alt='custom-thumbnail' className='h-full w-full object-contain' />
                        <Button
                          variant='ghost'
                          size='sm'
                          type='button'
                          className='absolute -right-2 -top-2 bg-background/90 shadow-md text-destructive'
                          onClick={() => {
                            updateFormData({ image: undefined });
                            form.setValue('img', undefined);
                          }}
                        >
                          X
                        </Button>
                      </div>
                      <div className='mt-2 text-sm text-muted-foreground'>
                        {(() => {
                          const fileName = formData.image.uri.split('/').pop() || '';
                          const imgPart = fileName.includes('img') ? 'img' + fileName.split('img')[1] : fileName;
                          return imgPart || `이미지 ID: ${formData.image.id}`;
                        })()}
                      </div>
                    </div>
                  )}
                </DefinitionRow>

                <DefinitionRow label='로티 파일' required>
                  <FormField
                    control={form.control}
                    name='file'
                    render={() => (
                      <FormItem>
                        <FormControl>
                          <AnimationFileUploader
                            fileState={fileState}
                            isEditMode={!!focusedId}
                            onFileUpload={handleFileUploadWithKey}
                            onReplaceStart={startReplace}
                            onResetToExisting={resetToExisting}
                            onRemoveFile={handleRemoveFile}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </DefinitionRow>
              </div>

              <div className='flex items-center justify-end gap-2 border-t bg-card px-4 py-3'>
                <Button type='button' variant='outline' onClick={close} disabled={isLoading}>
                  취소
                </Button>
                <Button type='submit' disabled={isLoading}>
                  {isLoading && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  {focusedId ? '변경사항 저장' : '커스텀 저장'}
                </Button>
              </div>
            </form>
          </Form>
        </>
      )}
    </>
  );
};

export default React.memo(CustomFormModal);
