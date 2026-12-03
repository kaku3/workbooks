import {formatValue} from '../utils/formatValue';

export function ValueField({label,value}: {label:string; value:unknown}) {
  const text=formatValue(value),compact=formatValue(value,false),long=compact.length>180||text.split('\n').length>20;
  return <div className="value-field"><span className="value-label">{label}</span>
    {long?<details><summary>{compact.slice(0,80)}… <span>展開</span></summary><pre>{text}</pre></details>:<pre>{compact}</pre>}
  </div>;
}
