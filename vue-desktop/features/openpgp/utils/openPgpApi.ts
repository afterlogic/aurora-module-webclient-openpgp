import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export async function postOpenPgpMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
): Promise<unknown> {
  const response = await getAjax().post({
    module: 'OpenPgpWebclient',
    method,
    parameters,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error('OpenPgpWebclient API request failed')
  }

  return response.Result
}
