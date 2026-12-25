import * as X from 'xlsx'
import {describe} from './batch'
export function inspect(buffer:ArrayBuffer){

   const book=X.read(buffer,{sheetRows:51,sheets:0,raw:true,codepage:65001,cellFormula:false})
   const sheet=book.Sheets[book.SheetNames[0]]
   if(!sheet?.['!ref']||X.utils.decode_range(sheet['!ref']).e.c>39)throw Error('请检查首个工作表是否为空或超过 40 列')
   const data=X.utils.sheet_to_json<string[]>(sheet,{header:1,raw:false,blankrows:false,defval:''})
   const headers=data[0].map(x=>String(x).trim())
   return {summary:describe([headers,...data.slice(1)]),length:data.length-1}
}
