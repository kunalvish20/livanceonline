import React,{useLayoutEffect,useRef} from 'react';
// Served from the same public path as the static website and original member app.
import {enhanceSelect} from './uniform-select.js';
export default function UniformSelect(props){const select=useRef(null),host=useRef(null),control=useRef(null);useLayoutEffect(()=>{control.current=enhanceSelect(select.current,host.current);return()=>{control.current?.destroy();control.current=null}},[]);useLayoutEffect(()=>{control.current?.sync()});return <span className="lv-select-wrap"><select ref={select} {...props}/><span ref={host}/></span>}
