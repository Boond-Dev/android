import { APP_BASE_URL } from '../../constants/app'

export default function(s=''){
    try{s = s.trim();} catch(e) {if(e)s='';}

    if (s.indexOf('data:')==0)
        return ''

    //protocol-relative: use the scheme the server itself is reached on (release
    //builds reject cleartext outside a local network, so http: broke these)
    if (s.indexOf('//')==0)
        return (APP_BASE_URL.indexOf('http:')==0 ? 'http:' : 'https:') + s;
    else if (s.indexOf('/')==0)
        return APP_BASE_URL+s;
    else
        return s;
}