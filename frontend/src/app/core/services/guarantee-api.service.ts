import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

export interface GuaranteeDocument { fileId:string; name:string; type:string; uploadedAt:string; }
export interface GuaranteeRecord {
  id:number; applicationReference:string; type:'HYPOTHEQUE'|'GAGE'; designation:string; status:string;
  estimatedValue:number|string|null; assessedOn:string|null; observations:string|null; securedAmount:number|string|null;
  registrationReference:string|null; registeredOn:string|null; required:boolean; constitutionConfirmed:boolean;
  documents:GuaranteeDocument[]; history:{event:string;detail:string|null;occurredAt:string}[]; version:string;
}

@Injectable({providedIn:'root'})
export class GuaranteeApiService {
  private readonly http=inject(HttpClient); private readonly api=inject(API_BASE_URL);
  list(reference:string):Observable<GuaranteeRecord[]>{return this.http.get<GuaranteeRecord[]>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties`);}
  propose(reference:string,type:'HYPOTHEQUE'|'GAGE',designation:string):Observable<GuaranteeRecord>{return this.http.post<GuaranteeRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties`,{type,designation});}
  update(reference:string,g:GuaranteeRecord,designation:string):Observable<GuaranteeRecord>{return this.http.patch<GuaranteeRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/${g.id}`,{designation},{headers:{'If-Match':`"${g.version}"`}});}
  assess(reference:string,id:number,value:number,assessedOn:string,observations:string):Observable<GuaranteeRecord>{return this.http.post<GuaranteeRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/${id}/evaluations`,{value,assessedOn,observations});}
  require(reference:string,id:number,decisionId:number,securedAmount:number):Observable<GuaranteeRecord>{return this.http.post<GuaranteeRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/${id}/exiger`,{decisionId,securedAmount});}
  confirm(reference:string,id:number,registrationReference:string,registeredOn:string,proofFileId:string):Observable<GuaranteeRecord>{return this.http.post<GuaranteeRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/${id}/constitution`,{registrationReference,registeredOn,proofFileId});}
  upload(reference:string,id:number,type:string,file:File):Observable<GuaranteeDocument>{const body=new FormData();body.append('file',file,file.name);return this.http.post<GuaranteeDocument>(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/${id}/justificatifs`,body,{params:{type}});}
  download(reference:string,fileId:string):Observable<Blob>{return this.http.get(`${this.api}/dossiers/${encodeURIComponent(reference)}/garanties/justificatifs/${encodeURIComponent(fileId)}`,{responseType:'blob'});}
}
