import worker from '../../worker/index'
export const onRequest = ({request,env}: {request:Request;env:Parameters<typeof worker.fetch>[1]}) => worker.fetch(request,env)
