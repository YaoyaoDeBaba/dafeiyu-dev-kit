import { createRequire as __devkitCreateRequire } from 'node:module';const require = __devkitCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports, module) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: /* @__PURE__ */ Symbol("kIsForOnEventAttribute"),
      kListener: /* @__PURE__ */ Symbol("kListener"),
      kStatusCode: /* @__PURE__ */ Symbol("status-code"),
      kWebSocket: /* @__PURE__ */ Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports, module) {
    "use strict";
    var { websocketMask, websocketUnmask } = __require("http");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (data instanceof ArrayBuffer) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module.exports = {
      concat,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = __require("bufferutil");
        module.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports, module) {
    "use strict";
    var kDone = /* @__PURE__ */ Symbol("kDone");
    var kRun = /* @__PURE__ */ Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports, module) {
    "use strict";
    var zlib = __require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = /* @__PURE__ */ Symbol("permessage-deflate");
    var kTotalLength = /* @__PURE__ */ Symbol("total-length");
    var kCallback = /* @__PURE__ */ Symbol("callback");
    var kBuffers = /* @__PURE__ */ Symbol("buffers");
    var kError = /* @__PURE__ */ Symbol("error");
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/reponse
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        const params = response[0];
        if (this._options.clientNoContextTakeover === false && params.client_no_context_takeover) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/reponse
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                const num = +value;
                if (!Number.isInteger(num) || num < 8 || num > 15) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = num;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              const num = +value;
              if (!Number.isInteger(num) || num < 8 || num > 15) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = num;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err2, result) => {
            done();
            callback(err2, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err2, result) => {
            done();
            callback(err2, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err2 = this._inflate[kError];
          if (err2) {
            this._inflate.close();
            this._inflate = null;
            callback(err2);
            return;
          }
          const data2 = bufferUtil.concat(
            this._inflate[kBuffers],
            this._inflate[kTotalLength]
          );
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module.exports = PerMessageDeflate2;
    function deflateOnData(chunk2) {
      this[kBuffers].push(chunk2);
      this[kTotalLength] += chunk2.length;
    }
    function inflateOnData(chunk2) {
      this[kTotalLength] += chunk2.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk2);
        return;
      }
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err2) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err2[kStatusCode] = 1007;
      this[kCallback](err2);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports, module) {
    "use strict";
    var { isUtf8 } = __require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = __require("utf-8-validate");
        module.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports, module) {
    "use strict";
    var { Writable } = __require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk2, encoding, cb) {
        if (this._opcode === 8 && this._state == GET_INFO) return cb();
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk2.length;
        this._buffers.push(chunk2);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) return this._buffers.shift();
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        const dst = Buffer.allocUnsafe(n);
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        const buf = this.consume(2);
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err2, buf) => {
          if (err2) return cb(err2);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err2 = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err2, this.createError);
        err2.code = errorCode;
        err2[kStatusCode] = statusCode;
        return err2;
      }
    };
    module.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports, module) {
    "use strict";
    var { Duplex } = __require("stream");
    var { randomFillSync } = __require("crypto");
    var {
      types: { isUint8Array }
    } = __require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = /* @__PURE__ */ Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset - 4] = mask[0];
        target[offset - 3] = mask[1];
        target[offset - 2] = mask[2];
        target[offset - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err2 = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err2, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err2) => {
          process.nextTick(onError, this, err2, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err2 = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err2, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module.exports = Sender2;
    function callCallbacks(sender, err2, cb) {
      if (typeof cb === "function") cb(err2);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err2);
      }
    }
    function onError(sender, err2, cb) {
      callCallbacks(sender, err2, cb);
      sender.onerror(err2);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports, module) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = /* @__PURE__ */ Symbol("kCode");
    var kData = /* @__PURE__ */ Symbol("kData");
    var kError = /* @__PURE__ */ Symbol("kError");
    var kMessage = /* @__PURE__ */ Symbol("kMessage");
    var kReason = /* @__PURE__ */ Symbol("kReason");
    var kTarget = /* @__PURE__ */ Symbol("kTarget");
    var kType = /* @__PURE__ */ Symbol("kType");
    var kWasClean = /* @__PURE__ */ Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var https = __require("https");
    var http2 = __require("http");
    var net2 = __require("net");
    var querystring = __require("querystring");
    var tls = __require("tls");
    var { randomBytes: randomBytes2, createHash: createHash2 } = __require("crypto");
    var { Duplex, Readable } = __require("stream");
    var { URL: URL2 } = __require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = /* @__PURE__ */ Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err2) => {
          if (err2) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL2) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL2(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL2(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err2 = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err2;
        } else {
          emitErrorAndClose(websocket, err2);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes2(16).toString("base64");
      const request = isSecure ? https.request : http2.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        req = websocket._req = request(opts);
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err2) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err2);
      });
      req.on("response", (res) => {
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL2(location, address);
          } catch (e) {
            const err2 = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err2);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash2("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err2) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err2) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err2) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err2);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net2.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net2.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err2 = new Error(message);
      Error.captureStackTrace(err2, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err2);
      } else {
        stream.destroy(err2);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err2 = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err2);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
        websocket._closeMessage.set(reason);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err2) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err2[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err2);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err2) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err2);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk2 = this.read(this._readableState.length);
        websocket._receiver.write(chunk2);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk2) {
      if (!this[kWebSocket]._receiver.write(chunk2)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports, module) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = __require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err2) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err2);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err2) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err2);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err2, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err2);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err3) {
          called = true;
          callback(err3);
        });
        ws.once("close", function close() {
          if (!called) callback(err2);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk2, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk2, encoding, callback);
          });
          return;
        }
        ws.send(chunk2, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var http2 = __require("http");
    var { Duplex } = __require("stream");
    var { createHash: createHash2 } = __require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http2.createServer((req, res) => {
            const body = http2.STATUS_CODES[426];
            res.writeHead(426, {
              "Content-Length": body.length,
              "Content-Type": "text/plain"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = +req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== 13 && version !== 8) {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err2) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err2) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === 8 ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash2("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server) {
      server._state = CLOSED;
      server.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http2.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http2.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
      if (server.listenerCount("wsClientError")) {
        const err2 = new Error(message);
        Error.captureStackTrace(err2, abortHandshakeOrEmitwsClientError);
        server.emit("wsClientError", err2, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// src/index.ts
import path10 from "node:path";

// src/sprite/start.ts
import path5 from "node:path";
import { existsSync as existsSync4, readFileSync as readFileSync4 } from "node:fs";
import { fileURLToPath } from "node:url";

// src/sprite/routes.ts
import { readFileSync } from "node:fs";

// src/sprite/loopback.ts
var HOST_ORIGIN_SCHEMES = /* @__PURE__ */ new Set(["dsh-app:"]);
var LOOPBACK_HOSTS = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
function hostnameOf(host) {
  const trimmed = host.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    if (end === -1) return trimmed;
    const rest = trimmed.slice(end + 1);
    if (rest !== "" && !/^:\d+$/.test(rest)) return trimmed;
    return trimmed.slice(0, end + 1);
  }
  const colon = trimmed.lastIndexOf(":");
  if (colon !== -1 && !trimmed.slice(0, colon).includes(":") && /^\d+$/.test(trimmed.slice(colon + 1))) {
    return trimmed.slice(0, colon);
  }
  return trimmed;
}
function hostIsLoopback(host) {
  if (host === void 0 || host.trim() === "") return false;
  return LOOPBACK_HOSTS.has(hostnameOf(host));
}
function originLooksLikeTheHostItself(origin) {
  try {
    const url = new URL(origin);
    if (HOST_ORIGIN_SCHEMES.has(url.protocol)) return true;
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return LOOPBACK_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}
function originIsLoopbackOrAbsent(origin) {
  if (origin === void 0 || origin.trim() === "") return true;
  return originLooksLikeTheHostItself(origin);
}
function applyCors(request, response) {
  const origin = request?.headers?.origin;
  if (origin === void 0 || origin.trim() === "" || !originLooksLikeTheHostItself(origin)) return;
  if (typeof response.setHeader !== "function") return;
  try {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "content-type, x-drc-pair");
    response.setHeader("Access-Control-Max-Age", "600");
  } catch {
  }
}
function preflight(request, response) {
  if (request.method !== "OPTIONS") return false;
  applyCors(request, response);
  response.writeHead(204, { "Access-Control-Max-Age": "600", "Content-Length": "0" });
  response.end();
  return true;
}

// src/sprite/routes.ts
var SPRITE_PAGE_ROUTE = "/plugins/dafeiyu-sprite/";
function spritePageHandler(deps) {
  let cached;
  const load = () => {
    if (cached) return cached;
    const html = readFileSync(deps.toolHtmlPath);
    cached = { html, etag: `"${html.byteLength}"` };
    return cached;
  };
  return (request, response) => {
    applyCors(request, response);
    if (preflight(request, response)) return;
    if (!hostIsLoopback(request.headers.host)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("host-not-loopback");
      return;
    }
    if (!originIsLoopbackOrAbsent(request.headers.origin)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("origin-not-trusted");
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("\u53EA\u652F\u6301 GET");
      return;
    }
    let page;
    try {
      page = load();
    } catch (error) {
      deps.log("\u5E8F\u5217\u5E27\u5DE5\u5177\u9875\u8BFB\u4E0D\u51FA\u6765", { message: String(error?.message ?? error).slice(0, 160) });
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(`\u5DE5\u5177\u9875\u8BFB\u4E0D\u51FA\u6765\uFF1A${String(error?.message ?? error).slice(0, 200)}`);
      return;
    }
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": page.html.byteLength,
      "Cache-Control": "no-store",
      ETag: page.etag
    });
    if (request.method === "HEAD") response.end();
    else response.end(page.html);
  };
}

// src/sprite/service.ts
import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import {
  createReadStream,
  existsSync as existsSync2,
  mkdirSync,
  readdirSync,
  readFileSync as readFileSync2,
  renameSync,
  statSync,
  writeFileSync as writeFileSync2
} from "node:fs";
import path3 from "node:path";

// src/sprite/png.ts
import { inflateSync } from "node:zlib";
var SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
var MAX_RAW_BYTES = 256 * 1024 * 1024;
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
function decodePng(png) {
  if (png.length < 8 || !png.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error("\u4E0D\u662F PNG \u6587\u4EF6\uFF1A\u6587\u4EF6\u5934\u7B7E\u540D\u4E0D\u5BF9");
  }
  let width = 0;
  let height = 0;
  let colorType = 0;
  let sawHeader = false;
  let sawEnd = false;
  const idat = [];
  let offset = 8;
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("latin1", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > png.length) {
      throw new Error(`PNG \u6570\u636E\u5757 ${type} \u8D8A\u754C\uFF1A\u58F0\u660E ${length} \u5B57\u8282\uFF0C\u6587\u4EF6\u91CC\u4E0D\u591F\uFF08\u6587\u4EF6\u88AB\u622A\u65AD\uFF1F\uFF09`);
    }
    const data = png.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      if (length !== 13) throw new Error(`PNG \u7684 IHDR \u957F\u5EA6\u5E94\u4E3A 13\uFF0C\u5B9E\u9645 ${length}`);
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      colorType = data[9];
      const compression = data[10];
      const filterMethod = data[11];
      const interlace = data[12];
      if (width === 0 || height === 0) throw new Error("PNG \u5BBD\u6216\u9AD8\u4E3A 0\uFF0C\u4E0D\u662F\u6709\u6548\u56FE\u7247");
      if (compression !== 0) throw new Error(`\u4E0D\u652F\u6301 PNG \u538B\u7F29\u65B9\u5F0F ${compression}\uFF08\u53EA\u652F\u6301 0=deflate\uFF09`);
      if (filterMethod !== 0) throw new Error(`\u4E0D\u652F\u6301 PNG \u8FC7\u6EE4\u65B9\u5F0F ${filterMethod}\uFF08\u53EA\u652F\u6301 0\uFF09`);
      if (bitDepth !== 8) throw new Error(`\u4E0D\u652F\u6301 ${bitDepth}-bit \u7684 PNG\uFF08\u53EA\u652F\u6301 8-bit\uFF0C\u5148\u7528\u56FE\u50CF\u5DE5\u5177\u8F6C\u6210 8-bit\uFF09`);
      if (colorType !== 6 && colorType !== 2) {
        throw new Error(
          `\u4E0D\u652F\u6301\u989C\u8272\u7C7B\u578B ${colorType} \u7684 PNG\uFF08\u53EA\u652F\u6301 6=RGBA / 2=RGB\uFF1B\u8C03\u8272\u677F\u56FE\u8BF7\u5148\u8F6C\u6210 RGBA\uFF09`
        );
      }
      if (interlace !== 0) {
        throw new Error(`\u4E0D\u652F\u6301\u9694\u884C\uFF08Adam7\uFF09PNG\uFF08\u9694\u884C=${interlace}\uFF09\uFF0C\u8BF7\u5148\u8F6C\u6210\u975E\u9694\u884C\u518D\u5206\u6790`);
      }
      sawHeader = true;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      sawEnd = true;
      break;
    }
    offset = dataEnd + 4;
  }
  if (!sawHeader) throw new Error("PNG \u7F3A\u5C11 IHDR \u6570\u636E\u5757\uFF1A\u4E0D\u662F\u5B8C\u6574\u7684 PNG");
  if (!sawEnd) throw new Error("PNG \u7F3A\u5C11 IEND \u6570\u636E\u5757\uFF1A\u6587\u4EF6\u4E0D\u5B8C\u6574");
  if (idat.length === 0) throw new Error("PNG \u7F3A\u5C11 IDAT \u6570\u636E\u5757\uFF1A\u6CA1\u6709\u50CF\u7D20\u6570\u636E");
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const expected = height * (stride + 1);
  if (!Number.isSafeInteger(expected) || expected > MAX_RAW_BYTES) {
    throw new Error(`PNG \u89E3\u538B\u540E\u6570\u636E\u8FC7\u5927\uFF08\u671F\u671B ${expected} \u5B57\u8282\uFF09\uFF0C\u8D85\u8FC7\u4E0A\u9650 ${MAX_RAW_BYTES} \u5B57\u8282`);
  }
  let raw;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch (error) {
    throw new Error(`PNG \u50CF\u7D20\u6570\u636E\u89E3\u538B\u5931\u8D25\uFF1A${String(error?.message ?? error)}`);
  }
  if (raw.length !== expected) {
    throw new Error(`PNG \u50CF\u7D20\u6570\u636E\u957F\u5EA6\u4E0D\u5BF9\uFF1A\u671F\u671B ${expected} \u5B57\u8282\uFF0C\u5B9E\u9645 ${raw.length} \u5B57\u8282\uFF08\u4F4D\u6DF1\u6216\u9694\u884C\u58F0\u660E\u4E0E\u5B9E\u9645\u4E0D\u7B26\uFF1F\uFF09`);
  }
  const rgba = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const lineStart = y * (stride + 1);
    const filter = raw[lineStart];
    if (filter > 4) throw new Error(`\u4E0D\u652F\u6301 PNG \u884C\u8FC7\u6EE4\u7C7B\u578B ${filter}\uFF08\u7B2C ${y} \u884C\uFF1B\u5408\u6CD5\u503C 0~4\uFF09`);
    const line = raw.subarray(lineStart + 1, lineStart + 1 + stride);
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const x = line[i];
      const a = i >= channels ? cur[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let value;
      switch (filter) {
        case 0:
          value = x;
          break;
        case 1:
          value = x + a;
          break;
        case 2:
          value = x + b;
          break;
        case 3:
          value = x + (a + b >> 1);
          break;
        default:
          value = x + paeth(a, b, c);
          break;
      }
      cur[i] = value & 255;
    }
    const outBase = y * width * 4;
    if (channels === 4) {
      rgba.set(cur, outBase);
    } else {
      for (let x = 0; x < width; x++) {
        const src = x * 3;
        const dst = outBase + x * 4;
        rgba[dst] = cur[src];
        rgba[dst + 1] = cur[src + 1];
        rgba[dst + 2] = cur[src + 2];
        rgba[dst + 3] = 255;
      }
    }
    prev = cur;
  }
  return { width, height, rgba };
}

// src/sprite/analyze.ts
var DEFAULT_ALPHA_CUT = 32;
var GREEN_MARGIN = 12;
var EDGE_RING = 2;
var MIN_BAND = 4;
var BAND_RATIO = 0.06;
function bandWidth(width, height) {
  return Math.max(MIN_BAND, Math.round(Math.min(width, height) * BAND_RATIO));
}
var BORDER_BAND_RATIO = 0.02;
var BORDER_BAND_MIN = 4;
var BORDER_WARN_RATIO = 0.05;
function borderBandWidth(width, height) {
  const a = Number(width);
  const b = Number(height);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    throw new Error(`borderBandWidth \u9700\u8981\u6B63\u7684\u5BBD\u9AD8\uFF0C\u6536\u5230 ${String(width)}\xD7${String(height)}`);
  }
  return Math.max(BORDER_BAND_MIN, Math.round(Math.min(a, b) * BORDER_BAND_RATIO));
}
function borderOpaqueRatio(png, options) {
  const alphaCut = options?.alphaCut ?? DEFAULT_ALPHA_CUT;
  if (!Number.isInteger(alphaCut) || alphaCut < 0 || alphaCut > 255) {
    throw new Error(`alphaCut \u5FC5\u987B\u662F 0~255 \u7684\u6574\u6570\uFF0C\u5B9E\u9645\u6536\u5230 ${String(alphaCut)}`);
  }
  const { width, height, rgba } = decodePng(png);
  const band = options?.bandPx ?? borderBandWidth(width, height);
  if (!Number.isInteger(band) || band <= 0) {
    throw new Error(`bandPx \u5FC5\u987B\u662F\u6B63\u6574\u6570\uFF0C\u5B9E\u9645\u6536\u5230 ${String(options?.bandPx)}`);
  }
  let pixels = 0;
  let opaque = 0;
  for (let y = 0; y < height; y++) {
    const inBandRow = y < band || y >= height - band;
    for (let x = 0; x < width; x++) {
      if (!(inBandRow || x < band || x >= width - band)) continue;
      pixels++;
      if (rgba[(y * width + x) * 4 + 3] > alphaCut) opaque++;
    }
  }
  return { width, height, bandPx: band, pixels, opaque, ratio: pixels === 0 ? 0 : opaque / pixels };
}
function borderOpaqueWarning(result, frame, limit = BORDER_WARN_RATIO) {
  if (!(result.ratio > limit)) return null;
  const percent = Math.round(result.ratio * 1e3) / 10;
  const where = typeof frame === "number" ? `\u7B2C ${frame} \u5E27\uFF0C` : "";
  return "\u753B\u9762\u8FB9\u7F18\u6709\u4E3B\u4F53/\u9053\u5177\u538B\u8FB9\uFF08\u53EF\u80FD\u662F\u624B\u6216\u7279\u6548\uFF09\uFF1A" + where + "\u8FB9\u6846\u5E26\u4E0D\u900F\u660E\u6BD4\u4F8B " + percent + "% > " + Math.round(limit * 100) + "%\uFF08\u5E26\u5BBD " + result.bandPx + "px\uFF09\u3002\u8FD9\u79CD\u5E27\u7684 bbox \u4F1A\u88AB\u6491\u5230\u753B\u6846\uFF0CcontentHeight/\u7F29\u653E\u4F1A\u8DDF\u7740\u9519\uFF0C\u5148\u770B\u6838\u5BF9\u56FE";
}
function analyzeSpritePng(png, options) {
  const alphaCut = options?.alphaCut ?? DEFAULT_ALPHA_CUT;
  if (!Number.isInteger(alphaCut) || alphaCut < 0 || alphaCut > 255) {
    throw new Error(`alphaCut \u5FC5\u987B\u662F 0~255 \u7684\u6574\u6570\uFF0C\u5B9E\u9645\u6536\u5230 ${String(alphaCut)}`);
  }
  const { width, height, rgba } = decodePng(png);
  const total = width * height;
  const band = bandWidth(width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let bandPixels = 0;
  let bandOpaque = 0;
  let bin0 = 0;
  let bin1 = 0;
  let bin2 = 0;
  let bin3 = 0;
  for (let y = 0; y < height; y++) {
    const inBandRow = y < band || y >= height - band;
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(y * width + x) * 4 + 3];
      if (alpha <= 32) bin0++;
      else if (alpha <= 128) bin1++;
      else if (alpha <= 192) bin2++;
      else bin3++;
      if (inBandRow || x < band || x >= width - band) {
        bandPixels++;
        if (alpha > alphaCut) bandOpaque++;
      }
      if (alpha > alphaCut) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const bbox = maxX >= 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
  let insideOpaque = 0;
  if (bbox !== null) {
    for (let y = bbox.y; y < bbox.y + bbox.h; y++) {
      for (let x = bbox.x; x < bbox.x + bbox.w; x++) {
        if (rgba[(y * width + x) * 4 + 3] > alphaCut) insideOpaque++;
      }
    }
  }
  const bgResidual = bandPixels === 0 ? 0 : bandOpaque / bandPixels;
  const subjectCoverage = bbox === null ? 0 : insideOpaque / (bbox.w * bbox.h);
  let edgeGreen = 0;
  if (bbox !== null) {
    const x0 = Math.max(0, bbox.x - EDGE_RING);
    const x1 = Math.min(width - 1, bbox.x + bbox.w - 1 + EDGE_RING);
    const y0 = Math.max(0, bbox.y - EDGE_RING);
    const y1 = Math.min(height - 1, bbox.y + bbox.h - 1 + EDGE_RING);
    let ring = 0;
    let green = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const inBox = x >= bbox.x && x < bbox.x + bbox.w && y >= bbox.y && y < bbox.y + bbox.h;
        if (inBox) continue;
        ring++;
        const i = (y * width + x) * 4;
        const r = rgba[i];
        const g = rgba[i + 1];
        const b = rgba[i + 2];
        if (g > r + GREEN_MARGIN && g > b + GREEN_MARGIN) green++;
      }
    }
    edgeGreen = ring === 0 ? 0 : green / ring;
  }
  return {
    width,
    height,
    bbox,
    bgResidual,
    subjectCoverage,
    edgeGreen,
    alphaHistogram: [bin0 / total, bin1 / total, bin2 / total, bin3 / total]
  };
}

// src/sprite/guard.ts
function assertKeyedPresent(keyedCount) {
  if (keyedCount > 0) return;
  if (keyedCount < 0) {
    throw new Error(
      "\u8BFB\u4E0D\u5230\u62A0\u56FE\u7F13\u5B58\u72B6\u6001\uFF08\u9875\u9762\u7684 keyState \u6CA1\u63A5\u901A\uFF09\u3002\u4E3A\u4E86\u4E0D\u7ED9\u4F60\u4E00\u5F20\u7EFF\u5E95\u56FE\uFF0C\u8FD9\u91CC\u76F4\u63A5\u505C\uFF1A\u8BF7\u91CD\u65B0 sprite_key_apply \u540E\u518D export\u3002"
    );
  }
  throw new Error(
    "\u62A0\u56FE\u7F13\u5B58\u662F\u7A7A\u7684\uFF08\u53EF\u80FD\u521A\u8DD1\u8FC7 sprite_key_preview / \u6539\u8FC7\u53C2\u6570\uFF09\u3002\u8BF7\u5148\u518D\u8DD1\u4E00\u6B21 sprite_key_apply\uFF0C\u7136\u540E\u7ACB\u523B export\u3002"
  );
}
function assertNotOpaque(stats, threshold = 0.99) {
  if (stats.alphaHistogram[3] <= threshold) return;
  throw new Error(
    "\u5BFC\u51FA\u7684\u56FE\u51E0\u4E4E\u5168\u4E0D\u900F\u660E\uFF08alpha \u5168 255\uFF09\uFF0C\u5927\u6982\u7387\u662F\u628A\u539F\u5E27\u62FC\u8FDB\u53BB\u4E86\uFF08\u7EFF\u5E95\uFF09\u3002\u5E38\u89C1\u539F\u56E0\uFF1A\u62A0\u56FE\u7F13\u5B58\u88AB\u6E05\u7A7A / \u952E\u8272\u4E0D\u5BF9\u3002\u8BF7\u91CD\u8DD1 sprite_key_apply \u540E\u518D\u5BFC\u51FA\u3002"
  );
}
function pickWorst(candidates) {
  let worst;
  let bestScore = -1;
  for (const candidate of candidates) {
    const { stats } = candidate;
    const score = stats.bgResidual + stats.edgeGreen + (1 - stats.subjectCoverage);
    if (score > bestScore) {
      bestScore = score;
      worst = {
        frame: candidate.frame,
        bgResidual: stats.bgResidual,
        edgeGreen: stats.edgeGreen,
        subjectCoverage: stats.subjectCoverage
      };
    }
  }
  return worst;
}
var MEASURED_REL_TOLERANCE = 5e-3;
var MEASURED_ABS_TOLERANCE_PX = 2;
function measuredMismatchWarning(achievedPx, measuredPx, tolerance = MEASURED_REL_TOLERANCE, absolutePx = MEASURED_ABS_TOLERANCE_PX) {
  if (typeof achievedPx !== "number" || !Number.isFinite(achievedPx)) return null;
  if (typeof measuredPx !== "number" || !Number.isFinite(measuredPx) || measuredPx <= 0) return null;
  const delta = Math.abs(measuredPx - achievedPx);
  if (!(delta > Math.max(absolutePx, measuredPx * tolerance))) return null;
  const percent = Math.round(delta / measuredPx * 1e3) / 10;
  const direction = measuredPx > achievedPx ? "\u5927" : "\u5C0F";
  return `\u53C2\u6570\u56DE\u663E\u4E0E\u6210\u54C1\u5B9E\u6D4B\u4E0D\u4E00\u81F4\uFF1A\u53C2\u6570 ${Math.round(achievedPx)}px / \u5B9E\u6D4B ${Math.round(measuredPx)}px\uFF08\u504F ${percent}%\uFF0C\u5DEE ${Math.round(delta)}px\uFF09\u3002achievedPx \u53EA\u662F"\u4F60\u7ED9\u7684 span/\u6574\u683C\u9AD8\u88AB\u7F29\u5230\u4E86\u591A\u5C11"\uFF0C\u6210\u54C1\u91CC alpha \u7684\u5185\u5BB9\u9AD8\u662F ${Math.round(measuredPx)}px\uFF08\u6BD4\u53C2\u6570${direction}\uFF09\u2014\u2014\u6309\u6210\u54C1\u8EAB\u9AD8\u5BF9\u9F50\u8BF7\u7528 measured.charHeightPx \u91CD\u7B97\uFF0C\u522B\u4FE1 achievedPx\u3002`;
}
var CORRECTION_REL_TOLERANCE = 0.01;
var CORRECTION_ABS_TOLERANCE_PX = 2;
function correctionFactorOf(target, measured, relTolerance = CORRECTION_REL_TOLERANCE, absolutePx = CORRECTION_ABS_TOLERANCE_PX) {
  if (typeof target !== "number" || !Number.isFinite(target) || target <= 0) return null;
  if (typeof measured !== "number" || !Number.isFinite(measured) || measured <= 0) return null;
  const delta = Math.abs(measured - target);
  if (!(delta > Math.max(absolutePx, target * relTolerance))) return null;
  return target / measured;
}
function correctionResidualWarning(target, after, relTolerance = CORRECTION_REL_TOLERANCE, absolutePx = CORRECTION_ABS_TOLERANCE_PX) {
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(after) || after <= 0) return null;
  const delta = Math.abs(after - target);
  if (!(delta > Math.max(absolutePx, target * relTolerance))) return null;
  const percent = Math.round(delta / target * 1e3) / 10;
  return `\u6821\u6B63\u4E00\u6B21\u540E\u4ECD\u5DEE ${percent}%\uFF1A\u76EE\u6807 ${Math.round(target)}px / \u5B9E\u6D4B ${Math.round(after)}px\uFF08\u5DEE ${Math.round(delta)}px\uFF0C\u5BB9\u5DEE 1%/2px\uFF09\u3002**\u4E0D\u518D\u91CD\u5BFC**\uFF08\u95ED\u73AF\u53EA\u8DD1\u4E00\u6B21\uFF0C\u907F\u514D\u632F\u8361\uFF09\u2014\u2014\u8FD8\u53EF\u80FD\u7684\u539F\u56E0\uFF1A\u7F29\u653E\u649E\u4E0A 300% \u4E0A\u9650\u3001span \u4E0E\u7D20\u6750\u7684\u8BED\u4E49\u70B9\u5BF9\u4E0D\u4E0A\u3001\u6216\u8FD9\u4E00\u6279\u5404\u5E27\u8EAB\u9AD8\u672C\u8EAB\u5C31\u4E0D\u4E00\u81F4\u3002`;
}
function anchorNotWrittenWarning(anchor) {
  return `\u951A\u70B9\u6CA1\u5199\u8FDB meta\uFF08anchorWritten:false\uFF09\uFF1A\u8FD9\u6B21\u7528\u7684\u662F\u9875\u9762\u5F53\u524D\u951A\u70B9 (anchorX=${anchor.anchorX}, anchorY=${anchor.anchorY})\uFF0C\u4E0D\u4F20 anchorX/anchorY \u65F6\u4E0B\u6E38\u5E38\u8BFB\u5230\u9ED8\u8BA4 0.5/0\uFF08\u89D2\u8272\u53EF\u80FD\u6A2A\u5411\u504F 20~40px\uFF09\u2014\u2014\u4F20 anchorX/anchorY\uFF080~1\uFF0CanchorY \u662F y-from-bottom\uFF09\u6216\u5148 sprite_set_anchor\u3002`;
}
function defaultFileNames(args) {
  const safeName = (args.name || "sheet").replace(/[\\/:*?"<>|]/g, "_");
  const base = args.fileName ?? `${safeName}_${args.cols}x${args.rows}`;
  const file = base.toLowerCase().endsWith(`.${args.format}`) ? base : `${base}.${args.format}`;
  const meta = args.metaName ?? `${file.replace(new RegExp(`\\.${args.format}$`, "i"), "")}.meta.json`;
  return { file, meta };
}
function gridFor(frames) {
  const total = Math.max(1, Math.floor(frames));
  const cols = Math.max(1, Math.ceil(Math.sqrt(total)));
  const rows = Math.max(1, Math.ceil(total / cols));
  return { cols, rows };
}
function checkGridCapacity(frames, cols, rows) {
  const capacity = Math.max(1, Math.floor(cols)) * Math.max(1, Math.floor(rows));
  if (frames > capacity) {
    throw new Error(
      `\u7F51\u683C\u585E\u4E0D\u4E0B\uFF1A${frames} \u5E27\u8981\u653E\u8FDB ${cols}\xD7${rows}=${capacity} \u683C\u3002\u4F1A\u9759\u9ED8\u4E22\u6389 ${frames - capacity} \u5E27\u2014\u2014\u8BF7\u628A cols/rows \u8C03\u5927\uFF0C\u6216\u4E0D\u4F20\u8BA9\u5DE5\u5177\u6309\u5E27\u6570\u81EA\u52A8\u63A8\u3002`
    );
  }
  const warnings = [];
  if (capacity >= frames * 2) {
    warnings.push(`\u7F51\u683C\u504F\u5927\uFF1A${cols}\xD7${rows}=${capacity} \u683C\u53EA\u653E ${frames} \u5E27\uFF0C\u672B\u5C3E\u4F1A\u7559\u5927\u7247\u7A7A\u683C`);
  }
  return { warnings };
}

// src/sprite/contact.ts
var CONTENT_ALPHA_CUT = 32;
var FULL_SCAN_LIMIT = 48;
var SAMPLE_LIMIT = 12;
var CLIP_EDGE_MIN_PX = 2;
var CLIP_EDGE_RATIO = 0.02;
function clipEdgeThreshold(edgeLength) {
  const len = Math.max(0, Math.round(Number(edgeLength) || 0));
  return Math.max(CLIP_EDGE_MIN_PX, Math.ceil(len * CLIP_EDGE_RATIO));
}
function medianOf(values) {
  if (values.length === 0) throw new Error("medianOf \u9700\u8981\u81F3\u5C11\u4E00\u4E2A\u6570\uFF08\u7A7A\u96C6\u5408\u6CA1\u6709\u4E2D\u4F4D\u6570\uFF09");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
function sampleCellIndices(total, limit = FULL_SCAN_LIMIT, take = SAMPLE_LIMIT) {
  const count = Math.max(0, Math.floor(total));
  if (count === 0) return [];
  if (count <= limit) return Array.from({ length: count }, (_one, index) => index);
  const picks = Math.max(2, Math.min(count, Math.floor(take)));
  const step = (count - 1) / (picks - 1);
  const out = [];
  for (let i = 0; i < picks; i++) {
    const index = Math.round(i * step);
    if (out[out.length - 1] !== index) out.push(index);
  }
  return out;
}
function cellContentOf(image, cell, index, col, row, alphaThreshold = CONTENT_ALPHA_CUT) {
  const x0 = Math.max(0, Math.round(cell.x));
  const y0 = Math.max(0, Math.round(cell.y));
  const x1 = Math.min(image.width, x0 + Math.max(0, Math.round(cell.w)));
  const y1 = Math.min(image.height, y0 + Math.max(0, Math.round(cell.h)));
  let minX = x1;
  let minY = y1;
  let maxX = -1;
  let maxY = -1;
  const verticalThreshold = clipEdgeThreshold(y1 - y0);
  const horizontalThreshold = clipEdgeThreshold(x1 - x0);
  const clipThreshold = {
    left: verticalThreshold,
    right: verticalThreshold,
    top: horizontalThreshold,
    bottom: horizontalThreshold
  };
  const edgePx = { left: 0, top: 0, right: 0, bottom: 0 };
  const countLeft = x0 > 0;
  const countTop = y0 > 0;
  const countRight = x1 < image.width;
  const countBottom = y1 < image.height;
  for (let y = y0; y < y1; y++) {
    const rowBase = y * image.width;
    for (let x = x0; x < x1; x++) {
      if (image.rgba[(rowBase + x) * 4 + 3] <= alphaThreshold) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (countLeft && x === x0) edgePx.left++;
      if (countRight && x === x1 - 1) edgePx.right++;
      if (countTop && y === y0) edgePx.top++;
      if (countBottom && y === y1 - 1) edgePx.bottom++;
    }
  }
  const clippedEdges = ["left", "top", "right", "bottom"].filter(
    (edge) => edgePx[edge] > clipThreshold[edge]
  );
  const clipped = clippedEdges.length > 0;
  if (maxX < 0 || maxY < 0) {
    return {
      index,
      col,
      row,
      bbox: null,
      charHeightPx: 0,
      headTopY: null,
      soleY: null,
      empty: true,
      clipped: false,
      edgePx: { left: 0, top: 0, right: 0, bottom: 0 },
      clippedEdges: [],
      clipThreshold
    };
  }
  const bbox = { x: minX - x0, y: minY - y0, w: maxX - minX + 1, h: maxY - minY + 1 };
  return {
    index,
    col,
    row,
    bbox,
    charHeightPx: maxY - minY + 1,
    headTopY: bbox.y,
    soleY: bbox.y + bbox.h - 1,
    empty: false,
    clipped,
    edgePx,
    clippedEdges,
    clipThreshold
  };
}
function measureSheet(image, options) {
  const cols = Math.max(1, Math.floor(options.cols));
  const rows = Math.max(1, Math.floor(options.rows));
  const cellWidth = Math.max(1, Math.round(options.cellWidth));
  const cellHeight = Math.max(1, Math.round(options.cellHeight));
  const alphaThreshold = options.alphaThreshold ?? CONTENT_ALPHA_CUT;
  const totalCells = cols * rows;
  const indices = sampleCellIndices(totalCells, options.fullScanLimit ?? FULL_SCAN_LIMIT, options.sampleLimit ?? SAMPLE_LIMIT);
  const perCell = [];
  for (const index of indices) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    perCell.push(
      cellContentOf(
        image,
        { x: col * cellWidth, y: row * cellHeight, w: cellWidth, h: cellHeight },
        index,
        col,
        row,
        alphaThreshold
      )
    );
  }
  const filled = perCell.filter((cell) => !cell.empty);
  const warnings = [];
  const sampled = indices.length < totalCells;
  if (sampled) {
    warnings.push(
      `\u6210\u54C1\u5171 ${totalCells} \u683C\uFF08>${FULL_SCAN_LIMIT}\uFF09\uFF0C\u53EA\u7B49\u95F4\u9694\u62BD\u4E86 ${indices.length} \u683C\u5B9E\u6D4B\uFF1B\u8981\u5168\u91CF\u770B\u5C31\u7528 sprite_measure \u9010\u5E27\u91CF\u3002`
    );
  }
  if (filled.length === 0) {
    warnings.push(
      `\u6210\u54C1\u56FE\u62BD\u6837\u683C\u5B50\u91CC\u91CF\u4E0D\u5230\u4EFB\u4F55\u5185\u5BB9\uFF08alpha>${alphaThreshold} \u7684\u50CF\u7D20\u4E00\u4E2A\u90FD\u6CA1\u6709\uFF09\u2014\u2014\u4E0D\u662F"\u8EAB\u9AD8 0px"\uFF0C\u662F\u8FD9\u5F20\u56FE\u53EF\u80FD\u5168\u900F/\u62FC\u9519\u4E86\uFF0C\u5148\u770B\u6838\u5BF9\u56FE\u3002`
    );
  } else if (filled.length < perCell.length) {
    warnings.push(`\u62BD\u6837 ${perCell.length} \u683C\u91CC\u6709 ${perCell.length - filled.length} \u683C\u662F\u7A7A\u7684\uFF08\u7F51\u683C\u6BD4\u5E27\u6570\u5927\u65F6\u672B\u5C3E\u6B63\u5E38\u7559\u7A7A\uFF09`);
  }
  const clipped = perCell.filter((cell) => cell.clipped);
  if (clipped.length > 0) {
    let worst;
    for (const cell of clipped) {
      for (const edge of cell.clippedEdges) {
        const px = cell.edgePx[edge];
        const threshold = cell.clipThreshold[edge];
        const ratio = px / Math.max(1, threshold);
        if (!worst || ratio > worst.ratio) worst = { cell, edge, px, threshold, ratio };
      }
    }
    warnings.push(
      `\u6709 ${clipped.length}/${perCell.length} \u683C\u7684\u5185\u5BB9**\u8D34\u8FB9\u50CF\u7D20\u6570**\u8D85\u8FC7\u9608\u503C\uFF08\u5224\u5B9A\u53E3\u5F84\uFF1A\u67D0\u6761\u8FB9\u4E0A\u7684\u8D34\u8FB9\u50CF\u7D20\u6570 > max(${CLIP_EDGE_MIN_PX}, ceil(\u8FB9\u957F\xD7${Math.round(CLIP_EDGE_RATIO * 100)}%))\uFF0C\u4E0D\u662F"\u8D34\u5230\u8FB9\u5C31\u7B97"\uFF09\uFF1B\u6700\u4E25\u91CD\u7684\u662F\u7B2C ${worst?.cell.index ?? clipped[0].index} \u683C\uFF08${worst?.edge ?? clipped[0].clippedEdges[0]} \u8FB9 ${worst?.px ?? 0}px / \u9608\u503C ${worst?.threshold ?? 0}px\uFF1B\u9010\u683C\u539F\u59CB\u8BA1\u6570\u5728 perCell[].edgePx \u91CC\uFF09\u2014\u2014\u6210\u7247\u88AB\u6A2A\u5207\u624D\u662F\u771F\u88AB\u88C1\uFF08\u8FD9\u4E00\u683C\u8EAB\u9AD8\u4F1A\u504F\u5C0F\uFF09\uFF1B\u7EC6\u5C16/\u6297\u952F\u9F7F\u8D34\u5230 pad \u8FB9\u754C\u5C5E\u4E8E\u6B63\u5E38\u3002`
    );
  }
  if (filled.length === 0) {
    return {
      charHeightPx: 0,
      bboxHeight: 0,
      semanticHeight: null,
      basis: "bbox",
      headTopY: null,
      soleY: null,
      cellWidth,
      cellHeight,
      totalCells,
      perCell,
      sampled,
      min: { charHeightPx: 0 },
      max: { charHeightPx: 0 },
      source: "sheet-rgba",
      warnings
    };
  }
  const heights = filled.map((cell) => cell.charHeightPx);
  const median2 = medianOf(heights);
  let representative = filled[0];
  for (const cell of filled) {
    const gap = Math.abs(cell.charHeightPx - median2);
    const best = Math.abs(representative.charHeightPx - median2);
    if (gap < best || gap === best && cell.charHeightPx > representative.charHeightPx) representative = cell;
  }
  return {
    charHeightPx: median2,
    // 这里只量了 alpha 包围盒：先如实标成 bbox（`semanticHeight` 未知）。
    // 谁要是给了 span 或者猜出了语义身高，由 `semantic.ts` 的 resolveMeasuredBasis 覆盖这两项。
    bboxHeight: median2,
    semanticHeight: null,
    basis: "bbox",
    headTopY: representative.headTopY,
    soleY: representative.soleY,
    cellWidth,
    cellHeight,
    totalCells,
    perCell,
    sampled,
    min: { charHeightPx: Math.min(...heights) },
    max: { charHeightPx: Math.max(...heights) },
    source: "sheet-rgba",
    warnings
  };
}
function deviates(cell, median2, pct = 0.05) {
  if (cell.empty || median2 <= 0) return false;
  return Math.abs(cell.charHeightPx - median2) / median2 > pct;
}
function parseColorHex(hex, label = "color") {
  const text = String(hex ?? "").trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(text)) {
    throw new Error(`${label} \u4E0D\u662F\u5408\u6CD5\u7684 #RRGGBB\uFF08\u6216 #RRGGBBAA\uFF09\uFF1A${String(hex)}`);
  }
  return {
    r: Number.parseInt(text.slice(0, 2), 16),
    g: Number.parseInt(text.slice(2, 4), 16),
    b: Number.parseInt(text.slice(4, 6), 16),
    a: text.length === 8 ? Number.parseInt(text.slice(6, 8), 16) : 255
  };
}
function createImage(width, height, fill) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const rgba = new Uint8Array(w * h * 4);
  if (fill) {
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = fill.r;
      rgba[i * 4 + 1] = fill.g;
      rgba[i * 4 + 2] = fill.b;
      rgba[i * 4 + 3] = fill.a;
    }
  }
  return { width: w, height: h, rgba };
}
function plotOver(image, x, y, color) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 0 || py < 0 || px >= image.width || py >= image.height) return;
  const sa = color.a / 255;
  if (sa <= 0) return;
  const i = (py * image.width + px) * 4;
  const da = image.rgba[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) {
    image.rgba[i] = 0;
    image.rgba[i + 1] = 0;
    image.rgba[i + 2] = 0;
    image.rgba[i + 3] = 0;
    return;
  }
  const mix = (s, d) => Math.round((s * sa + d * da * (1 - sa)) / outA);
  image.rgba[i] = mix(color.r, image.rgba[i]);
  image.rgba[i + 1] = mix(color.g, image.rgba[i + 1]);
  image.rgba[i + 2] = mix(color.b, image.rgba[i + 2]);
  image.rgba[i + 3] = Math.round(outA * 255);
}
var HALO = { r: 0, g: 0, b: 0, a: 120 };
function drawHLine(image, x0, x1, y, color, halo = true) {
  const from = Math.min(x0, x1);
  const to = Math.max(x0, x1);
  if (halo) {
    for (let x = from; x <= to; x++) {
      plotOver(image, x, y - 1, HALO);
      plotOver(image, x, y + 1, HALO);
    }
  }
  for (let x = from; x <= to; x++) plotOver(image, x, y, color);
}
function drawVLine(image, x, y0, y1, color, halo = true) {
  const from = Math.min(y0, y1);
  const to = Math.max(y0, y1);
  if (halo) {
    for (let y = from; y <= to; y++) {
      plotOver(image, x - 1, y, HALO);
      plotOver(image, x + 1, y, HALO);
    }
  }
  for (let y = from; y <= to; y++) plotOver(image, x, y, color);
}
function drawCross(image, x, y, color, arm = 4) {
  drawHLine(image, x - arm, x + arm, y, color);
  drawVLine(image, x, y - arm, y + arm, color);
}
function blit(dst, src, dx, dy, region) {
  const rect = region ?? { x: 0, y: 0, w: src.width, h: src.height };
  const sx0 = Math.max(0, Math.round(rect.x));
  const sy0 = Math.max(0, Math.round(rect.y));
  const sx1 = Math.min(src.width, sx0 + Math.max(0, Math.round(rect.w)));
  const sy1 = Math.min(src.height, sy0 + Math.max(0, Math.round(rect.h)));
  for (let y = sy0; y < sy1; y++) {
    for (let x = sx0; x < sx1; x++) {
      const i = (y * src.width + x) * 4;
      const a = src.rgba[i + 3];
      if (a === 0) continue;
      plotOver(dst, x - sx0 + dx, y - sy0 + dy, { r: src.rgba[i], g: src.rgba[i + 1], b: src.rgba[i + 2], a });
    }
  }
}
function cloneImage(image) {
  return { width: image.width, height: image.height, rgba: new Uint8Array(image.rgba) };
}
function drawCellOverlay(sheet, measurement, options) {
  const image = cloneImage(sheet);
  const headColor = parseColorHex("#ff00ff", "headColor");
  const soleColor = parseColorHex("#00e5ff", "soleColor");
  const anchorColor = parseColorHex("#ffffff", "anchorColor");
  const warnColor = parseColorHex("#ffd400", "warnColor");
  const pct = options.deviationPct ?? 0.05;
  const flagged = [];
  for (const cell of measurement.perCell) {
    const cellX = cell.col * measurement.cellWidth;
    const cellY = cell.row * measurement.cellHeight;
    const odd = deviates(cell, measurement.charHeightPx, pct);
    if (odd) flagged.push(cell.index);
    const head = odd ? warnColor : headColor;
    const sole = odd ? warnColor : soleColor;
    if (cell.headTopY !== null) {
      drawHLine(image, cellX, cellX + measurement.cellWidth - 1, cellY + cell.headTopY, head, true);
    }
    if (cell.soleY !== null) {
      drawHLine(image, cellX, cellX + measurement.cellWidth - 1, cellY + cell.soleY, sole, true);
    }
    const ax = cellX + Math.max(0, Math.min(measurement.cellWidth - 1, Math.round(options.anchorX * measurement.cellWidth)));
    const ay = cellY + Math.max(0, Math.min(measurement.cellHeight - 1, Math.round((1 - options.anchorY) * measurement.cellHeight)));
    drawCross(image, ax, ay, odd ? warnColor : anchorColor, Math.max(3, Math.round(measurement.cellWidth / 32)));
  }
  return { image, flagged };
}
var BASELINE_DARK_BG = "#202030";
var BASELINE_LIGHT_BG = "#f2f2f5";
var BASELINE_LUMA_SPLIT = 128;
function contentLumaOf(image, cell, alphaThreshold = CONTENT_ALPHA_CUT) {
  const x0 = Math.max(0, Math.round(cell.x));
  const y0 = Math.max(0, Math.round(cell.y));
  const x1 = Math.min(image.width, x0 + Math.max(0, Math.round(cell.w)));
  const y1 = Math.min(image.height, y0 + Math.max(0, Math.round(cell.h)));
  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y++) {
    const rowBase = y * image.width;
    for (let x = x0; x < x1; x++) {
      const at = (rowBase + x) * 4;
      if (image.rgba[at + 3] <= alphaThreshold) continue;
      sum += (299 * image.rgba[at] + 587 * image.rgba[at + 1] + 114 * image.rgba[at + 2]) / 1e3;
      count++;
    }
  }
  return count === 0 ? null : sum / count;
}
function adaptiveBaselineBackground(meanLuma) {
  if (meanLuma === null || !Number.isFinite(meanLuma)) {
    return {
      hex: BASELINE_DARK_BG,
      meanLuma: null,
      adaptive: true,
      reason: `\u91CF\u4E0D\u5230\u5185\u5BB9\u4EAE\u5EA6\uFF0C\u7528\u9ED8\u8BA4\u6DF1\u5E95 ${BASELINE_DARK_BG}`
    };
  }
  const luma = Math.round(meanLuma);
  if (meanLuma >= BASELINE_LUMA_SPLIT) {
    return {
      hex: BASELINE_DARK_BG,
      meanLuma: luma,
      adaptive: true,
      reason: `\u4E3B\u4F53\u5E73\u5747\u4EAE\u5EA6 ${luma}\uFF08\u504F\u4EAE\uFF09\u2192 \u6DF1\u5E95 ${BASELINE_DARK_BG}\uFF0C\u6D45\u8272\u89D2\u8272\u4E0D\u4F1A\u7CCA\u5728\u5E95\u8272\u91CC`
    };
  }
  return {
    hex: BASELINE_LIGHT_BG,
    meanLuma: luma,
    adaptive: true,
    reason: `\u4E3B\u4F53\u5E73\u5747\u4EAE\u5EA6 ${luma}\uFF08\u504F\u6697\uFF09\u2192 \u6D45\u5E95 ${BASELINE_LIGHT_BG}\uFF0C\u6DF1\u8272\u8F6E\u5ED3\u624D\u770B\u5F97\u51FA\u6765`
  };
}
function anchorConventionWarnings(entries) {
  const warnings = [];
  const byConvention = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const convention = String(entry.convention ?? "y-from-bottom").trim() || "y-from-bottom";
    byConvention.set(convention, [...byConvention.get(convention) ?? [], entry.name]);
  }
  if (byConvention.size > 1) {
    const detail = [...byConvention.entries()].map(([convention, names]) => `${convention}: ${names.join("\u3001")}`).join("\uFF1B");
    warnings.push(
      `\u4E00\u7EC4\u91CC\u951A\u70B9\u53E3\u5F84\u6DF7\u7528\uFF08${detail}\uFF09\uFF1A\u53E3\u5F84\u7591\u4F3C\u4E0D\u4E00\u81F4\uFF0C\u753B\u51FA\u6765\u7684\u5730\u5E73\u7EBF\u53EF\u80FD\u6574\u4F53\u504F\u79FB\u2014\u2014\u5148\u7EDF\u4E00\u6210 y-from-bottom \u518D\u8DD1\u51C6\u7EF3\u56FE\uFF08meta \u91CC\u5199 anchorConvention \u4E5F\u6551\u4E0D\u4E86\u6DF7\u7528\u7684\u503C\uFF09`
    );
  }
  for (const entry of entries) {
    const topDown = entry.anchorYTopDown;
    if (typeof topDown !== "number" || !Number.isFinite(topDown)) continue;
    const impliedTopDown = 1 - entry.anchorY;
    if (Math.abs(impliedTopDown - topDown) > 1e-3) {
      warnings.push(
        `${entry.name} \u7684 anchorY=${roundOf(entry.anchorY)}\uFF08y-from-bottom\uFF09\u53CD\u63A8 y-from-top=${roundOf(impliedTopDown)}\uFF0C\u4F46 meta \u91CC\u7684 anchorYTopDown=${roundOf(topDown)}\uFF1A\u53E3\u5F84\u7591\u4F3C\u4E0D\u4E00\u81F4\uFF0C\u753B\u51FA\u6765\u7684\u5730\u5E73\u7EBF\u53EF\u80FD\u6574\u4F53\u504F\u79FB\uFF08\u672C\u6B21\u6309 y-from-bottom \u5904\u7406\uFF0C\u5148\u6838\u5BF9 meta \u8FD9\u4E00\u5BF9\u5B57\u6BB5\uFF09`
      );
    }
  }
  return warnings;
}
function roundOf(value) {
  return Math.round(value * 1e3) / 1e3;
}
function composeBaseline(inputs, options = {}) {
  if (inputs.length === 0) throw new Error("\u51C6\u7EF3\u56FE\u9700\u8981\u81F3\u5C11\u4E00\u5F20\u56FE\u96C6");
  const gap = Math.max(0, Math.round(options.gap ?? 8));
  const padding = Math.max(0, Math.round(options.padding ?? 4));
  const alphaThreshold = options.alphaThreshold ?? CONTENT_ALPHA_CUT;
  const anchors = inputs.map((input) => {
    if (!(input.anchorX >= 0 && input.anchorX <= 1)) throw new Error(`${input.name} \u7684 anchorX \u4E0D\u5728 0~1\uFF1A${input.anchorX}`);
    if (!(input.anchorY >= 0 && input.anchorY <= 1)) throw new Error(`${input.name} \u7684 anchorY \u4E0D\u5728 0~1\uFF1A${input.anchorY}`);
    const cellWidth = Math.max(1, Math.round(input.cellWidth));
    const cellHeight = Math.max(1, Math.round(input.cellHeight));
    const anchorYPx = Math.max(0, Math.min(cellHeight - 1, Math.round((1 - input.anchorY) * cellHeight)));
    const anchorXPx = Math.max(0, Math.min(cellWidth - 1, Math.round(input.anchorX * cellWidth)));
    const cols = Math.max(1, Math.floor(input.cols));
    const cellIndex = Math.max(0, Math.floor(input.cellIndex));
    const rect = { x: cellIndex % cols * cellWidth, y: Math.floor(cellIndex / cols) * cellHeight, w: cellWidth, h: cellHeight };
    return { input, cellWidth, cellHeight, anchorYPx, anchorXPx, cols, cellIndex, rect };
  });
  const warnings = [];
  const lumaSamples = anchors.map((one3) => contentLumaOf(one3.input.image, one3.rect, alphaThreshold)).filter((one3) => one3 !== null);
  const meanLuma = lumaSamples.length === 0 ? null : lumaSamples.reduce((sum, one3) => sum + one3, 0) / lumaSamples.length;
  const background = typeof options.background === "string" ? { hex: options.background, meanLuma: meanLuma === null ? null : Math.round(meanLuma), adaptive: false } : adaptiveBaselineBackground(meanLuma);
  if (background.adaptive) warnings.push(`\u5E95\u8272\u81EA\u9002\u5E94\uFF1A${background.reason}\uFF08\u8981\u56FA\u5B9A\u7684\u5E95\u8272\u5C31\u663E\u5F0F\u4F20 background\uFF09`);
  const fill = parseColorHex(background.hex, "background");
  const topSpace = Math.max(...anchors.map((one3) => one3.anchorYPx));
  const bottomSpace = Math.max(...anchors.map((one3) => one3.cellHeight - one3.anchorYPx));
  const width = 2 * padding + anchors.reduce((sum, one3) => sum + one3.cellWidth, 0) + gap * (anchors.length - 1);
  const height = 2 * padding + topSpace + bottomSpace;
  const image = createImage(width, height, fill);
  const baselineY = padding + topSpace;
  const items = [];
  let cursorX = padding;
  for (const one3 of anchors) {
    const { input, cellWidth, cellHeight, anchorYPx, anchorXPx, cellIndex, rect } = one3;
    const drawX = cursorX;
    const drawY = baselineY - anchorYPx;
    blit(image, input.image, drawX, drawY, rect);
    const content = cellContentOf(
      input.image,
      rect,
      cellIndex,
      Math.floor(rect.x / cellWidth),
      Math.floor(rect.y / cellHeight),
      alphaThreshold
    );
    if (content.empty) {
      warnings.push(`${input.name} \u7684\u7B2C ${cellIndex} \u683C\u662F\u7A7A\u7684\uFF08\u91CF\u4E0D\u5230\u5185\u5BB9\uFF09\uFF0C\u8FD9\u4E00\u6761\u4E0D\u53C2\u4E0E\u5934\u9876\u7EBF`);
    }
    items.push({
      name: input.name,
      cellIndex,
      charHeightPx: content.charHeightPx,
      anchorX: input.anchorX,
      anchorY: input.anchorY,
      anchorXPx,
      anchorYPx,
      headTopY: content.headTopY,
      soleY: content.soleY,
      drawX,
      drawY,
      empty: content.empty
    });
    cursorX += cellWidth + gap;
  }
  const baselineColor = parseColorHex("#00e5ff", "baselineColor");
  const headColor = parseColorHex("#ff00ff", "headColor");
  const axisColor = parseColorHex("#33ff99", "axisColor");
  const filled = items.filter((item) => !item.empty);
  const headTops = filled.map((item) => item.drawY + (item.headTopY ?? 0));
  const headTopY = headTops.length > 0 ? medianOf(headTops) : null;
  for (const item of items) {
    drawVLine(image, item.drawX + item.anchorXPx, 0, height - 1, axisColor, true);
  }
  drawHLine(image, 0, width - 1, baselineY, baselineColor, true);
  if (headTopY !== null) drawHLine(image, 0, width - 1, headTopY, headColor, true);
  if (filled.length > 0) {
    for (const item of filled) {
      drawCross(image, item.drawX + item.anchorXPx, item.drawY + (item.headTopY ?? 0), headColor, 3);
    }
  }
  const heights = filled.map((item) => item.charHeightPx);
  if (heights.length > 1) {
    const median2 = medianOf(heights);
    const spread = (Math.max(...heights) - Math.min(...heights)) / Math.max(1, median2);
    if (spread > 0.01) {
      warnings.push(
        `\u7EC4\u5185\u8EAB\u9AD8\u5DEE ${(spread * 100).toFixed(1)}%\uFF08\u6700\u5927 ${Math.max(...heights)}px / \u6700\u5C0F ${Math.min(...heights)}px\uFF09\uFF0C\u8D85\u8FC7 1% \u5C31\u8BE5\u67E5\u662F\u54EA\u4E00\u6761\u7684\u7F29\u653E/\u88C1\u526A\u51FA\u4E86\u95EE\u9898\u3002`
      );
    }
    const topSpread = Math.max(...headTops) - Math.min(...headTops);
    const tolerance = Math.max(2, Math.round(median2 * 0.01));
    if (topSpread > tolerance) {
      warnings.push(
        `\u5404\u683C\u5934\u9876\u884C\u6781\u5DEE ${topSpread}px\uFF08\u5BB9\u5DEE ${tolerance}px\uFF09\uFF1A\u8EAB\u9AD8\u867D\u7136\u4E00\u6837\uFF0C\u4F46\u951A\u70B9/\u951A\u70B9\u53E3\u5F84\u4E0D\u4E00\u81F4\uFF0C\u56FE\u4E0A\u80FD\u770B\u5230\u5934\u9876\u9519\u4F4D\u2014\u2014\u5148\u6838\u5BF9 meta \u7684 anchorX/anchorY \u662F\u5426\u540C\u4E00\u5957\u3002`
      );
    }
  }
  return { image, width, height, baselineY, headTopY, background, items, warnings };
}

// src/sprite/encode.ts
import { deflateSync } from "node:zlib";
var SIGNATURE2 = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
var MAX_RGBA_BYTES = 512 * 1024 * 1024;
var CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 3988292384 ^ c >>> 1 : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 4294967295;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBytes = Buffer.from(type, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, crc]);
}
function assertImage(image) {
  if (!image || typeof image !== "object") throw new Error("encodePng \u9700\u8981\u4E00\u4E2A {width,height,rgba} \u5BF9\u8C61");
  const width = Number(image.width);
  const height = Number(image.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error(`encodePng \u7684\u5BBD\u9AD8\u5FC5\u987B\u662F\u6B63\u6574\u6570\uFF0C\u6536\u5230 ${String(image.width)}\xD7${String(image.height)}`);
  }
  const rgba = image.rgba;
  if (!(rgba instanceof Uint8Array)) throw new Error("encodePng \u7684 rgba \u5FC5\u987B\u662F Uint8Array");
  const expected = width * height * 4;
  if (!Number.isSafeInteger(expected) || expected > MAX_RGBA_BYTES) {
    throw new Error(`encodePng \u7684\u50CF\u7D20\u91CF\u8FC7\u5927\uFF08${width}\xD7${height}\xD74=${expected} \u5B57\u8282\uFF09\uFF0C\u4E0A\u9650 ${MAX_RGBA_BYTES}`);
  }
  if (rgba.length !== expected) {
    throw new Error(`encodePng \u7684 rgba \u957F\u5EA6\u4E0D\u5BF9\uFF1A${width}\xD7${height}\xD74 \u5E94\u4E3A ${expected}\uFF0C\u5B9E\u9645 ${rgba.length}`);
  }
  return { width, height, rgba };
}
function encodePng(image) {
  const { width, height, rgba } = assertImage(image);
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const lineStart = y * (stride + 1);
    raw[lineStart] = 0;
    for (let i = 0; i < stride; i++) raw[lineStart + 1 + i] = rgba[y * stride + i];
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    SIGNATURE2,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

// src/sprite/browser.ts
import { spawn as spawn2 } from "node:child_process";
import http from "node:http";
import net from "node:net";
import os2 from "node:os";
import path2 from "node:path";
import { existsSync, mkdtempSync, rmSync } from "node:fs";

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// src/sprite/orphans.ts
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
function killProcessTree(pid, log) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
        // 同 browser.ts 的理由：子进程别继承宿主的工作目录（会把安装目录钉住，导致 DSH 自更新失败）
        cwd: os.tmpdir()
      }).on("error", () => void 0);
      return;
    } catch {
    }
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    log?.("\u6740\u8FDB\u7A0B\u5931\u8D25\uFF08\u53EF\u80FD\u5DF2\u7ECF\u9000\u51FA\uFF09", { pid });
  }
}
function startParentWatchdog(options) {
  const { browserPid, parentPid, profileDir } = options;
  if (process.platform !== "win32") return;
  if (!Number.isInteger(browserPid) || browserPid <= 0 || !Number.isInteger(parentPid) || parentPid <= 0) return;
  try {
    const scriptPath = path.join(profileDir, "watchdog.ps1");
    const script = [
      '$ErrorActionPreference = "SilentlyContinue"',
      `$parentPid = ${parentPid}`,
      `$browserPid = ${browserPid}`,
      "while ($true) {",
      "  Start-Sleep -Seconds 10",
      "  $parent = Get-Process -Id $parentPid -ErrorAction SilentlyContinue",
      "  $browser = Get-Process -Id $browserPid -ErrorAction SilentlyContinue",
      // 浏览器自己退了（正常关闭）就收工，别常驻
      "  if (-not $browser) { break }",
      // 父进程没了 → 孤儿：整棵树杀掉
      "  if (-not $parent) {",
      "    & taskkill.exe /PID $browserPid /T /F 2>$null | Out-Null",
      "    break",
      "  }",
      "}",
      ""
    ].join("\r\n");
    writeFileSync(scriptPath, script, "utf8");
    const watcher = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
      {
        stdio: "ignore",
        windowsHide: true,
        // ⚠️ **不能**用 `detached: true`：实测在 Windows 上让 powershell.exe 以 detached 方式起，
        // 它会「立刻以退出码 0 结束、一行都不执行」（无控制台初始化失败）。
        // 不 detached 也照样能活过父进程被强杀——Windows 不会自动杀子进程，那正是我们要的。
        detached: false,
        // 同 browser.ts：子进程别把安装目录当 cwd（会让 DSH 自更新改名失败）
        cwd: os.tmpdir()
      }
    );
    watcher.unref();
  } catch (error) {
    options.log?.("\u770B\u95E8\u72D7\u6CA1\u8D77\u6765\uFF08\u4E0D\u5F71\u54CD\u4F7F\u7528\uFF09", { message: String(error?.message ?? error).slice(0, 120) });
  }
}
async function listOurSpriteBrowsers() {
  if (process.platform !== "win32") return [];
  try {
    const out = await new Promise((resolve) => {
      const ps = spawn(
        "powershell",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue | ForEach-Object { if ($_.CommandLine -match "--headless" -and $_.CommandLine -match "--user-data-dir=.*drc-sprite-") { "$($_.ProcessId)|$($_.ParentProcessId)" } }`
        ],
        { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, cwd: os.tmpdir() }
      );
      let text = "";
      ps.stdout?.on("data", (chunk2) => {
        text += chunk2.toString("utf8");
      });
      ps.on("error", () => resolve(""));
      ps.on("close", () => resolve(text));
    });
    const rows = [];
    for (const line of out.split(/\r?\n/)) {
      const m = /^(\d+)\|(\d+)$/.exec(line.trim());
      if (!m) continue;
      rows.push({ pid: Number(m[1]), ppid: Number(m[2]) });
    }
    return rows;
  } catch {
    return [];
  }
}
async function sweepOrphanBrowsers(log) {
  const rows = await listOurSpriteBrowsers();
  if (rows.length === 0) return 0;
  let killed = 0;
  const seen = /* @__PURE__ */ new Set();
  for (const row of rows) {
    if (seen.has(row.pid)) continue;
    seen.add(row.pid);
    if (processAlive(row.ppid)) continue;
    killProcessTree(row.pid, log);
    killed += 1;
  }
  if (killed > 0) log?.("\u6E05\u6389\u6B8B\u7559\u7684\u65E0\u5934\u6D4F\u89C8\u5668", { count: killed });
  return killed;
}

// src/sprite/browser.ts
function findBrowser(explicit) {
  if (explicit) return existsSync(explicit) ? explicit : void 0;
  const env = (process.env.DAFEIYU_SPRITE_BROWSER ?? "").trim();
  if (env !== "") return existsSync(env) ? env : void 0;
  const candidates = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
  ];
  return candidates.find((candidate) => existsSync(candidate));
}
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => port > 0 ? resolve(port) : reject(new Error("\u62FF\u4E0D\u5230\u7A7A\u95F2\u7AEF\u53E3")));
    });
  });
}
function getJson(url, timeoutMs = 2e3) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, { timeout: timeoutMs }, (response) => {
      const chunks = [];
      response.on("data", (chunk2) => chunks.push(chunk2));
      response.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on("timeout", () => request.destroy(new Error("CDP \u63A2\u6D4B\u8D85\u65F6")));
    request.on("error", reject);
  });
}
var wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function launchBrowser(options) {
  const log = options.log ?? (() => void 0);
  const executable = findBrowser(options.executable);
  if (!executable) {
    throw new Error("\u627E\u4E0D\u5230 Edge/Chrome\uFF1A\u53EF\u4EE5\u7528\u73AF\u5883\u53D8\u91CF DAFEIYU_SPRITE_BROWSER \u6307\u5B9A\u53EF\u6267\u884C\u6587\u4EF6\u8DEF\u5F84");
  }
  const port = await freePort();
  const profileDir = mkdtempSync(path2.join(os2.tmpdir(), "drc-sprite-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    "--mute-audio",
    "--hide-scrollbars",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "about:blank"
  ];
  const child = spawn2(executable, args, { stdio: "ignore", windowsHide: true, cwd: profileDir });
  if (typeof child.pid === "number") {
    startParentWatchdog({ browserPid: child.pid, parentPid: process.pid, profileDir, log });
  }
  let closed = false;
  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (typeof child.pid === "number") killProcessTree(child.pid, log);
    await wait(120);
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch {
    }
  };
  const readyTimeout = options.readyTimeoutMs ?? 2e4;
  const deadline = Date.now() + readyTimeout;
  let target;
  while (Date.now() < deadline) {
    try {
      const list = await getJson(`http://127.0.0.1:${port}/json/list`);
      target = list.find((row) => row.type === "page" && typeof row.webSocketDebuggerUrl === "string");
      if (target) break;
    } catch {
    }
    await wait(200);
  }
  if (!target?.webSocketDebuggerUrl) {
    await cleanup();
    throw new Error(`\u6D4F\u89C8\u5668\u8D77\u6765\u4E86\u4F46\u6CA1\u6709\u53EF\u7528\u7684\u9875\u9762\uFF08\u7AEF\u53E3 ${port}\uFF0C\u7B49\u4E86 ${Math.round(readyTimeout / 1e3)} \u79D2\uFF09`);
  }
  const socket = new import_websocket.default(target.webSocketDebuggerUrl, { perMessageDeflate: false });
  let nextId = 1;
  const pending = /* @__PURE__ */ new Map();
  const send = (method, params) => {
    const id = nextId++;
    socket.send(JSON.stringify({ id, method, ...params === void 0 ? {} : { params } }));
    return id;
  };
  const call = (method, params, timeoutMs = 15e3) => {
    const id = send(method, params);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP ${method} \u8D85\u65F6\uFF08${timeoutMs}ms\uFF09`));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
    });
  };
  socket.on("message", (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString("utf8"));
    } catch {
      return;
    }
    if (typeof message.id !== "number") return;
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    clearTimeout(waiter.timer);
    if (message.error) waiter.reject(new Error(message.error.message ?? "CDP \u9519\u8BEF"));
    else waiter.resolve(message.result);
  });
  socket.on("close", () => {
    for (const [id, waiter] of pending) {
      pending.delete(id);
      clearTimeout(waiter.timer);
      waiter.reject(new Error("CDP \u8FDE\u63A5\u65AD\u4E86\uFF08\u6D4F\u89C8\u5668\u88AB\u5173\u6389\uFF1F\uFF09"));
    }
  });
  await new Promise((resolve, reject) => {
    socket.once("open", () => resolve());
    socket.once("error", (error) => reject(error));
    setTimeout(() => reject(new Error("\u8FDE\u4E0D\u4E0A CDP WebSocket")), 1e4);
  });
  try {
    await call("Page.enable");
    await call("Runtime.enable");
    await call("Page.navigate", { url: options.toolUrl }, 2e4);
  } catch (error) {
    try {
      socket.close();
    } catch {
    }
    await cleanup();
    throw error;
  }
  const evaluate = async (expression, timeoutMs = 3e4) => {
    const result = await call(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true, userGesture: false },
      timeoutMs
    );
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "\u9875\u9762\u6267\u884C\u51FA\u9519";
      throw new Error(detail.slice(0, 400));
    }
    return result.result?.value;
  };
  const pageDeadline = Date.now() + readyTimeout;
  const readyExpression = options.readyExpression ?? "document.readyState === 'complete' && !!(window.__spriteAgent && window.__spriteAgent.ready)";
  let bridged = false;
  while (Date.now() < pageDeadline) {
    try {
      bridged = await evaluate(readyExpression, 5e3);
      if (bridged) break;
    } catch {
    }
    await wait(300);
  }
  if (!bridged) {
    const state = await evaluate('String(document.readyState) + " @" + location.href', 5e3).catch(() => "\u8BFB\u53D6\u5931\u8D25");
    log("\u5E8F\u5217\u5E27\u5DE5\u5177\u9875\u6CA1\u5C31\u7EEA", { url: options.toolUrl, state });
    try {
      socket.close();
    } catch {
    }
    await cleanup();
    throw new Error(`\u5DE5\u5177\u9875\u6CA1\u5C31\u7EEA\uFF08${state}\uFF09\u3002\u68C0\u67E5\u9759\u6001\u8DEF\u7531 /plugins/dafeiyu-sprite/ \u4E0E\u8865\u4E01\u662F\u5426\u6253\u597D`);
  }
  return {
    pageUrl: options.toolUrl,
    evaluate,
    async close() {
      try {
        socket.close();
      } catch {
      }
      await cleanup();
    }
  };
}

// src/sprite/match.ts
function intRect(rect, label) {
  const x = Math.round(Number(rect.x));
  const y = Math.round(Number(rect.y));
  const w = Math.round(Number(rect.w));
  const h = Math.round(Number(rect.h));
  if (![x, y, w, h].every((value) => Number.isFinite(value))) {
    throw new Error(`${label} \u5FC5\u987B\u662F\u56DB\u4E2A\u6709\u9650\u6570\u5B57\uFF08x,y,w,h\uFF09`);
  }
  if (w <= 0 || h <= 0) throw new Error(`${label} \u7684\u5BBD\u9AD8\u5FC5\u987B\u4E3A\u6B63\uFF08\u6536\u5230 ${w}x${h}\uFF09`);
  return { x, y, w, h };
}
function clampRect(rect, width, height) {
  const x0 = Math.max(0, Math.min(width, Math.round(rect.x)));
  const y0 = Math.max(0, Math.min(height, Math.round(rect.y)));
  const x1 = Math.max(0, Math.min(width, Math.round(rect.x + rect.w)));
  const y1 = Math.max(0, Math.min(height, Math.round(rect.y + rect.h)));
  if (x1 - x0 <= 0 || y1 - y0 <= 0) return void 0;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function clampNumber(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
function round4(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 1e4) / 1e4;
}
function cropRgba(image, rect) {
  const box = intRect(rect, "rect");
  if (box.x < 0 || box.y < 0 || box.x + box.w > image.width || box.y + box.h > image.height) {
    throw new Error(
      `\u77E9\u5F62 ${box.x},${box.y} ${box.w}x${box.h} \u8D85\u51FA\u4E86\u5E27 ${image.width}x${image.height}\uFF08\u50CF\u7D20\u5750\u6807\uFF0C\u5DE6\u4E0A\u539F\u70B9\uFF09`
    );
  }
  const out = new Uint8Array(box.w * box.h * 4);
  const stride = image.width * 4;
  for (let y = 0; y < box.h; y++) {
    const from = (box.y + y) * stride + box.x * 4;
    out.set(image.rgba.subarray(from, from + box.w * 4), y * box.w * 4);
  }
  return { width: box.w, height: box.h, rgba: out };
}
var grayCache = /* @__PURE__ */ new WeakMap();
function toGray(image) {
  const hit = grayCache.get(image);
  if (hit) return hit;
  const { width, height, rgba } = image;
  const data = new Float32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const alpha = rgba[p + 3] / 255;
    data[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) * alpha;
  }
  const gray = { width, height, data };
  grayCache.set(image, gray);
  return gray;
}
function cropGray(image, rect) {
  const box = intRect(rect, "rect");
  if (box.x < 0 || box.y < 0 || box.x + box.w > image.width || box.y + box.h > image.height) {
    throw new Error(
      `\u77E9\u5F62 ${box.x},${box.y} ${box.w}x${box.h} \u8D85\u51FA\u4E86\u56FE ${image.width}x${image.height}\uFF08\u50CF\u7D20\u5750\u6807\uFF0C\u5DE6\u4E0A\u539F\u70B9\uFF09`
    );
  }
  const data = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) {
    const from = (box.y + y) * image.width + box.x;
    data.set(image.data.subarray(from, from + box.w), y * box.w);
  }
  return { width: box.w, height: box.h, data };
}
function maskPoints(mask) {
  let count = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 1) count++;
  const xs = new Int32Array(count);
  const ys = new Int32Array(count);
  let at = 0;
  for (let y = 0; y < mask.height; y++) {
    const row = y * mask.width;
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[row + x] === 1) {
        xs[at] = x;
        ys[at] = y;
        at++;
      }
    }
  }
  return { xs, ys, count, area: count };
}
function resampleGray(image, scale) {
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`\u91CD\u91C7\u6837\u6BD4\u4F8B\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${scale}\uFF09`);
  if (Math.abs(scale - 1) < 1e-9) return image;
  const w = Math.max(1, Math.round(image.width * scale));
  const h = Math.max(1, Math.round(image.height * scale));
  const data = new Float32Array(w * h);
  const sx = image.width / w;
  const sy = image.height / h;
  for (let y = 0; y < h; y++) {
    const fy = clampNumber((y + 0.5) * sy - 0.5, 0, image.height - 1);
    const y0 = Math.floor(fy);
    const wy = fy - y0;
    const y1 = Math.min(image.height - 1, y0 + 1);
    for (let x = 0; x < w; x++) {
      const fx = clampNumber((x + 0.5) * sx - 0.5, 0, image.width - 1);
      const x0 = Math.floor(fx);
      const wx = fx - x0;
      const x1 = Math.min(image.width - 1, x0 + 1);
      const v00 = image.data[y0 * image.width + x0];
      const v01 = image.data[y0 * image.width + x1];
      const v10 = image.data[y1 * image.width + x0];
      const v11 = image.data[y1 * image.width + x1];
      data[y * w + x] = (v00 * (1 - wx) + v01 * wx) * (1 - wy) + (v10 * (1 - wx) + v11 * wx) * wy;
    }
  }
  return { width: w, height: h, data };
}
var downsampleCache = /* @__PURE__ */ new WeakMap();
function downsampleGray(image, factor) {
  const f = Math.max(1, Math.round(factor));
  if (f === 1) return image;
  let bucket = downsampleCache.get(image);
  if (!bucket) {
    bucket = /* @__PURE__ */ new Map();
    downsampleCache.set(image, bucket);
  }
  const hit = bucket.get(f);
  if (hit) return hit;
  const w = Math.max(1, Math.floor(image.width / f));
  const h = Math.max(1, Math.floor(image.height / f));
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const yStart = y * f;
    const yEnd = Math.min(image.height, yStart + f);
    for (let x = 0; x < w; x++) {
      const xStart = x * f;
      const xEnd = Math.min(image.width, xStart + f);
      let sum = 0;
      let n = 0;
      for (let yy = yStart; yy < yEnd; yy++) {
        const row = yy * image.width;
        for (let xx = xStart; xx < xEnd; xx++) {
          sum += image.data[row + xx];
          n++;
        }
      }
      data[y * w + x] = n > 0 ? sum / n : 0;
    }
  }
  const out = { width: w, height: h, data };
  bucket.set(f, out);
  return out;
}
var integralCache = /* @__PURE__ */ new WeakMap();
function integralOf(image) {
  const hit = integralCache.get(image);
  if (hit) return hit;
  const stride = image.width + 1;
  const sum = new Float64Array(stride * (image.height + 1));
  const sumSq = new Float64Array(stride * (image.height + 1));
  for (let y = 0; y < image.height; y++) {
    let rowSum = 0;
    let rowSumSq = 0;
    const src = y * image.width;
    const out = (y + 1) * stride;
    const prev = y * stride;
    for (let x = 0; x < image.width; x++) {
      const value = image.data[src + x];
      rowSum += value;
      rowSumSq += value * value;
      sum[out + x + 1] = sum[prev + x + 1] + rowSum;
      sumSq[out + x + 1] = sumSq[prev + x + 1] + rowSumSq;
    }
  }
  const built = { stride, sum, sumSq };
  integralCache.set(image, built);
  return built;
}
function rectSum(plane, stride, x, y, w, h) {
  return plane[(y + h) * stride + x + w] - plane[y * stride + x + w] - plane[(y + h) * stride + x] + plane[y * stride + x];
}
function templateStatsOf(template) {
  const n = template.width * template.height;
  if (n < 1) return void 0;
  let sumT = 0;
  let sumT2 = 0;
  for (let i = 0; i < n; i++) {
    const value = template.data[i];
    sumT += value;
    sumT2 += value * value;
  }
  const varT = sumT2 - sumT * sumT / n;
  if (!(varT > 1e-9)) return void 0;
  return { sumT, sumT2, n, varT };
}
function nccAtOffset(image, template, stats, x, y) {
  const tw = template.width;
  const th = template.height;
  if (x < 0 || y < 0 || x + tw > image.width || y + th > image.height) return void 0;
  const integral = integralOf(image);
  const stride = integral.stride;
  const sumG = rectSum(integral.sum, stride, x, y, tw, th);
  const sumG2 = rectSum(integral.sumSq, stride, x, y, tw, th);
  const varG = sumG2 - sumG * sumG / stats.n;
  if (!(varG > 1e-9)) return void 0;
  let cross = 0;
  for (let ty = 0; ty < th; ty++) {
    const gRow = (y + ty) * image.width + x;
    const tRow = ty * tw;
    for (let tx = 0; tx < tw; tx++) cross += template.data[tRow + tx] * image.data[gRow + tx];
  }
  return (cross - stats.sumT * sumG / stats.n) / Math.sqrt(stats.varT * varG);
}
function nccScoreAt(image, template, x, y) {
  const stats = templateStatsOf(template);
  if (!stats) return void 0;
  return nccAtOffset(image, template, stats, x, y);
}
function nccSearch(image, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  if (tw < 1 || th < 1) return void 0;
  if (tw > image.width || th > image.height) return void 0;
  const step = Math.max(1, Math.round(options.step ?? 1));
  const wanted = options.rect ?? { x: 0, y: 0, w: image.width, h: image.height };
  const box = clampRect(wanted, image.width, image.height);
  if (!box) return void 0;
  const maxX = box.x + box.w - tw;
  const maxY = box.y + box.h - th;
  if (maxX < box.x || maxY < box.y) return void 0;
  const stats = templateStatsOf(template);
  if (!stats) return { x: box.x, y: box.y, score: 0 };
  let best;
  for (let y = box.y; y <= maxY; y += step) {
    for (let x = box.x; x <= maxX; x += step) {
      const score = nccAtOffset(image, template, stats, x, y);
      if (score === void 0) continue;
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  return best;
}
function nccSearchTopK(image, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  const k = Math.max(1, Math.round(options.k ?? 3));
  const minSep = Math.max(1, Math.round(options.minSep ?? Math.max(tw, th) / 2));
  if (tw < 1 || th < 1 || tw > image.width || th > image.height) return [];
  const step = Math.max(1, Math.round(options.step ?? 1));
  const box = clampRect(options.rect ?? { x: 0, y: 0, w: image.width, h: image.height }, image.width, image.height);
  if (!box) return [];
  const maxX = box.x + box.w - tw;
  const maxY = box.y + box.h - th;
  if (maxX < box.x || maxY < box.y) return [];
  const stats = templateStatsOf(template);
  if (!stats) return [];
  const hits = [];
  for (let y = box.y; y <= maxY; y += step) {
    for (let x = box.x; x <= maxX; x += step) {
      const score = nccAtOffset(image, template, stats, x, y);
      if (score === void 0) continue;
      hits.push({ x, y, score });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const hit of hits) {
    if (picked.length >= k) break;
    if (picked.some((one3) => Math.abs(one3.x - hit.x) < minSep && Math.abs(one3.y - hit.y) < minSep)) continue;
    picked.push(hit);
  }
  return picked;
}
function nccCandidates(image, template, options = {}) {
  const step = Math.max(1, Math.round(options.step ?? 1));
  const k = Math.max(1, Math.round(options.k ?? 3));
  const rect = options.rect ? { rect: options.rect } : {};
  if (step <= 1) {
    const hit = nccSearch(image, template, rect);
    return hit ? [hit] : [];
  }
  const tops = nccSearchTopK(image, template, {
    ...rect,
    step,
    k,
    minSep: Math.max(2 * step, Math.max(template.width, template.height) / 2)
  });
  const radius = 2 * step;
  const out = [];
  for (const top of tops) {
    const hit = nccSearch(image, template, {
      rect: {
        x: top.x - radius,
        y: top.y - radius,
        w: template.width + 2 * radius,
        h: template.height + 2 * radius
      },
      step: 1
    });
    if (hit) out.push(hit);
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}
function matchTemplate(source, template, options = {}) {
  return matchGray(toGray(source), toGray(template), options);
}
function matchGray(source, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  if (tw < 1 || th < 1) return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u6A21\u677F\u662F\u7A7A\u7684\uFF08\u5BBD\u6216\u9AD8 \u2264 0\uFF09" };
  const searchRect = options.searchRect ?? { x: 0, y: 0, w: source.width, h: source.height };
  const box = clampRect(searchRect, source.width, source.height);
  if (!box) {
    return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u641C\u7D22\u533A\u57DF\u4E0E\u5E27\u6CA1\u6709\u4EA4\u96C6" };
  }
  if (box.w < tw || box.h < th) {
    return {
      found: false,
      x: 0,
      y: 0,
      score: 0,
      space: "frame",
      reason: `\u641C\u7D22\u533A\u57DF ${box.w}x${box.h} \u6BD4\u6A21\u677F ${tw}x${th} \u8FD8\u5C0F\uFF08\u653E\u4E0D\u4E0B\u4EFB\u4F55\u4E00\u4E2A\u504F\u79FB\uFF09`
    };
  }
  if (!templateStatsOf(template)) {
    return {
      found: false,
      x: 0,
      y: 0,
      score: 0,
      space: "frame",
      reason: "\u6A21\u677F\u662F\u7EAF\u8272/\u51E0\u4E4E\u65E0\u53D8\u5316\uFF08\u65B9\u5DEE 0\uFF09\uFF0CNCC \u65E0\u5B9A\u4E49\uFF1A\u6362\u4E00\u5757\u6709\u7EB9\u7406\u7684\u533A\u57DF\uFF08\u7EBD\u6263\u3001\u5FBD\u7AE0\u3001\u773C\u775B\uFF09"
    };
  }
  const factors = pyramidFactors(tw, th);
  const budget = options.maxOpsPerLevel ?? 12e7;
  let candidates = [];
  let first = true;
  for (const factor of factors) {
    const image = downsampleGray(source, factor);
    const tpl = downsampleGray(template, factor);
    if (tpl.width < 1 || tpl.height < 1) continue;
    if (tpl.width > image.width || tpl.height > image.height) continue;
    const next = [];
    if (first) {
      const scaled = clampRect(
        { x: box.x / factor, y: box.y / factor, w: box.w / factor, h: box.h / factor },
        image.width,
        image.height
      );
      if (!scaled) continue;
      const offsets = Math.max(1, scaled.w - tpl.width + 1) * Math.max(1, scaled.h - tpl.height + 1);
      const ops = offsets * tpl.width * tpl.height;
      const step = ops > budget ? Math.min(8, Math.ceil(Math.sqrt(ops / budget))) : 1;
      const hits = nccCandidates(image, tpl, { rect: scaled, step, k: 3 });
      for (const hit of hits) next.push({ factor, x: hit.x, y: hit.y, score: hit.score, step });
      first = false;
    } else {
      for (const prev of candidates) {
        const centerX = Math.round(prev.x * prev.factor / factor);
        const centerY = Math.round(prev.y * prev.factor / factor);
        const radius = Math.max(2, Math.ceil(prev.step * prev.factor / factor) + 1);
        const window = {
          x: centerX - radius,
          y: centerY - radius,
          w: tpl.width + 2 * radius,
          h: tpl.height + 2 * radius
        };
        const hit = nccSearch(image, tpl, { rect: window, step: 1 });
        if (hit) next.push({ factor, x: hit.x, y: hit.y, score: hit.score, step: 1 });
      }
    }
    if (next.length === 0) {
      return {
        found: false,
        x: 0,
        y: 0,
        score: 0,
        space: "frame",
        reason: `\u91D1\u5B57\u5854 1/${factor} \u5C42\u6CA1\u80FD\u7B97\u51FA\u5019\u9009\uFF08\u6A21\u677F\u5728\u8BE5\u5C42 ${tpl.width}x${tpl.height}\uFF0C\u53EF\u80FD\u592A\u5C0F\uFF09`
      };
    }
    next.sort((a, b) => b.score - a.score);
    candidates = next.slice(0, 3);
  }
  const best = candidates[0];
  if (!best) {
    return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u6CA1\u6709\u53EF\u7528\u7684\u91D1\u5B57\u5854\u5C42\uFF08\u5E27\u592A\u5C0F\uFF09" };
  }
  const minScore = clampNumber(options.minScore ?? 0.85, -1, 1);
  const score = best.score;
  if (score >= minScore) {
    return { found: true, x: best.x, y: best.y, score: round4(score), space: "frame" };
  }
  return {
    found: false,
    x: best.x,
    y: best.y,
    score: round4(score),
    space: "frame",
    reason: `\u6700\u9AD8\u5206 ${round4(score)} \u4F4E\u4E8E\u9608\u503C ${minScore}\uFF08\u4F4D\u7F6E\u4ECD\u56DE\u4F20\uFF0C\u53EF\u636E\u6B64\u5224\u65AD"\u5DEE\u591A\u5C11"\uFF09`
  };
}
function pyramidFactors(templateWidth, templateHeight) {
  const minDim = Math.min(templateWidth, templateHeight);
  if (minDim >= 32) return [4, 2, 1];
  if (minDim >= 16) return [2, 1];
  return [1];
}
function scaleGrid(range = {}, defaults = { min: 0.85, max: 1.15, step: 0.01 }, cap = 31) {
  const lo0 = clampNumber(Number(range.min ?? defaults.min), 0.1, 4);
  const hi0 = clampNumber(Number(range.max ?? defaults.max), 0.1, 4);
  const step0 = clampNumber(Number(range.step ?? defaults.step), 1e-3, 1);
  const lo = Math.min(lo0, hi0);
  const hi = Math.max(lo0, hi0);
  const natural = Math.floor((hi - lo) / step0 + 1e-9) + 1;
  const count = Math.max(1, Math.min(cap, natural));
  const step = count === 1 ? 0 : (hi - lo) / (count - 1);
  const out = [];
  for (let i = 0; i < count; i++) out.push(round4(lo + i * step));
  if (out.length === 0) out.push(round4(lo));
  return out;
}
function choosePeak(curve) {
  if (curve.length === 0) return void 0;
  let top = -Infinity;
  for (const one3 of curve) if (one3.score > top) top = one3.score;
  let first = -1;
  let last = -1;
  for (let i = 0; i < curve.length; i++) {
    if (curve[i].score >= top - 1e-9) {
      if (first < 0) first = i;
      last = i;
    }
  }
  const middle = curve[Math.floor((first + last) / 2)];
  return middle?.scale;
}
function parabolaOffset(before, mid, after) {
  const denominator = before - 2 * mid + after;
  if (!(Math.abs(denominator) > 1e-9)) return 0;
  return clampNumber(0.5 * (before - after) / denominator, -0.5, 0.5);
}
function refineScaleParabola(curve) {
  if (curve.length < 3) return void 0;
  let peak = 0;
  for (let i = 1; i < curve.length; i++) if (curve[i].score > curve[peak].score) peak = i;
  if (peak === 0 || peak === curve.length - 1) return void 0;
  const prev = curve[peak - 1];
  const mid = curve[peak];
  const next = curve[peak + 1];
  const step = mid.scale - prev.scale;
  if (!(Math.abs(step) > 1e-9)) return void 0;
  const delta = parabolaOffset(prev.score, mid.score, next.score);
  return mid.scale + delta * step;
}
function coarseFactorOf(frameWidth, frameHeight, minTemplateDim) {
  const small = Math.min(frameWidth, frameHeight);
  if (minTemplateDim >= 40 && small >= 128) return 4;
  if (minTemplateDim >= 12 && small >= 48) return 2;
  return 1;
}
function fitFeatureFrame(reference, frame, options) {
  const specs = options.templates;
  if (!Array.isArray(specs) || specs.length === 0) throw new Error("\u81F3\u5C11\u8981\u7ED9 1 \u4E2A\u7279\u5F81\u6A21\u677F\uFF08templates\uFF09");
  if (specs.length > 8) throw new Error(`\u7279\u5F81\u6A21\u677F\u6700\u591A 8 \u4E2A\uFF08\u6536\u5230 ${specs.length} \u4E2A\uFF09\uFF0C2 \u4E2A\u6700\u7A33`);
  const refGray = toGray(reference);
  const frameGray = toGray(frame);
  const templates = specs.map((spec, index) => {
    const rect = intRect(spec.rect, `templates[${index}].rect`);
    const gray = cropGray(refGray, rect);
    return {
      gray,
      origin: { x: rect.x, y: rect.y },
      weight: Math.max(1e-4, Number(spec.weight ?? 1))
    };
  });
  const minDim = Math.min(...templates.map((one3) => Math.min(one3.gray.width, one3.gray.height)));
  const grid = scaleGrid(options.scale);
  const span = grid[grid.length - 1] - grid[0];
  const userStep = grid.length > 1 ? grid[1] - grid[0] : 0.01;
  const coarseStep = Math.max(0.02, span / 9, userStep);
  const evaluate = (scales, factor, radius, seeds) => {
    const image = downsampleGray(frameGray, factor);
    const results = [];
    for (const scale of scales) {
      let weighted = 0;
      let weightSum = 0;
      const positions = [];
      const scores = [];
      let usable = true;
      for (let i = 0; i < templates.length; i++) {
        const one3 = templates[i];
        const tpl = resampleGray(one3.gray, scale / factor);
        if (tpl.width < 2 || tpl.height < 2 || tpl.width > image.width || tpl.height > image.height) {
          usable = false;
          break;
        }
        if (!templateStatsOf(tpl)) {
          usable = false;
          break;
        }
        let rect;
        if (seeds) {
          const seed2 = seeds[i];
          const centerX = Math.round(seed2.x / factor);
          const centerY = Math.round(seed2.y / factor);
          rect = {
            x: centerX - radius,
            y: centerY - radius,
            w: tpl.width + 2 * radius,
            h: tpl.height + 2 * radius
          };
        } else {
          rect = { x: 0, y: 0, w: image.width, h: image.height };
        }
        const offsets = Math.max(1, Math.min(rect.w, image.width) - tpl.width + 1) * Math.max(1, Math.min(rect.h, image.height) - tpl.height + 1);
        const ops = offsets * tpl.width * tpl.height;
        if (!seeds && ops > 12e7) {
          throw new Error(
            `\u7279\u5F81\u6A21\u677F\u592A\u5927\uFF08\u7F29\u653E\u540E ${tpl.width}x${tpl.height}\uFF09\uFF1A\u7C97\u641C\u8981\u7B97 ${Math.round(ops / 1e6)}M \u6B21\u4E58\u52A0\uFF0C\u8BF7\u628A\u6A21\u677F\u88C1\u5230 16~64px \u89C1\u65B9\uFF08\u9009\u7EBD\u6263/\u773C\u775B\u8FD9\u7C7B\u5C0F\u800C\u7A33\u7684\u7279\u5F81\uFF0C\u522B\u6846\u6574\u9897\u5934\uFF09`
          );
        }
        const hit = nccSearch(image, tpl, { rect, step: 1 });
        if (!hit || hit.score < -0.99) {
          usable = false;
          break;
        }
        weighted += hit.score * one3.weight;
        weightSum += one3.weight;
        positions.push({ x: hit.x * factor, y: hit.y * factor });
        scores.push(hit.score);
      }
      if (!usable || weightSum <= 0) continue;
      results.push({ scale, score: weighted / weightSum, positions, scores, curve: [] });
    }
    if (results.length === 0) return void 0;
    const curve = results.map((one3) => ({ scale: one3.scale, score: one3.score }));
    const chosen = choosePeak(curve);
    const winner = results.find((one3) => one3.scale === chosen) ?? results[0];
    winner.curve = curve;
    return winner;
  };
  const factor0 = coarseFactorOf(frame.width, frame.height, minDim);
  const midFactor = factor0 > 2 ? 2 : factor0;
  const skip = Math.max(1, Math.round(coarseStep / Math.max(userStep, 1e-6)));
  const coarseScales = grid.filter((_value, index) => index % skip === 0);
  let current;
  if (options.seed) {
    const seed2 = options.seed;
    const wanted = grid.filter((value) => Math.abs(value - seed2.scale) <= coarseStep + 1e-9);
    const seeds = templates.map((_one, index) => seed2.positions[index] ?? { x: 0, y: 0 });
    current = evaluate(wanted.length > 0 ? wanted : [seed2.scale], midFactor, 10, seeds);
    if (current && current.score < 0.6) current = void 0;
  }
  if (!current) {
    current = evaluate(coarseScales.length > 0 ? coarseScales : grid, factor0, 0, void 0);
  }
  if (!current) {
    throw new Error(
      `\u5C3A\u5EA6 ${grid[0]}~${grid[grid.length - 1]} \u5168\u90FD\u4E0D\u884C\uFF1A\u6A21\u677F\u7F29\u653E\u540E\u653E\u4E0D\u8FDB ${frame.width}x${frame.height} \u7684\u5E27`
    );
  }
  const fineScales = grid.filter((value) => Math.abs(value - current.scale) <= coarseStep + 1e-9);
  const refined = evaluate(fineScales.length > 0 ? fineScales : [current.scale], midFactor, 10, current.positions);
  if (refined) current = refined;
  const lastScales = grid.filter(
    (value) => Math.abs(value - current.scale) <= Math.max(3 * Math.max(userStep, 5e-3), coarseStep) + 1e-9
  );
  const finalStage = evaluate(lastScales.length > 0 ? lastScales : [current.scale], 1, 2, current.positions);
  let atFullRes = finalStage !== void 0;
  if (finalStage) current = finalStage;
  const peak = refineScaleParabola(current.curve);
  if (peak !== void 0 && Math.abs(peak - current.scale) > 1e-6) {
    const polished = evaluate([round4(peak)], 1, 2, current.positions);
    if (polished && polished.score >= current.score - 0.02) {
      current = polished;
      atFullRes = true;
    }
  }
  const refinedPositions = current.positions.map((position, index) => {
    if (!atFullRes) return position;
    const tpl = resampleGray(templates[index].gray, current.scale);
    const base = { x: Math.round(position.x), y: Math.round(position.y) };
    const center = nccScoreAt(frameGray, tpl, base.x, base.y);
    if (center === void 0) return position;
    const axis = (dx2, dy2) => nccScoreAt(frameGray, tpl, base.x + dx2, base.y + dy2) ?? center;
    return {
      x: base.x + parabolaOffset(axis(-1, 0), center, axis(1, 0)),
      y: base.y + parabolaOffset(axis(0, -1), center, axis(0, 1))
    };
  });
  const translations = refinedPositions.map((position, index) => {
    const origin = templates[index].origin;
    return { x: position.x - origin.x * current.scale, y: position.y - origin.y * current.scale };
  });
  let sumWeight = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < translations.length; i++) {
    const weight = templates[i].weight;
    dx += translations[i].x * weight;
    dy += translations[i].y * weight;
    sumWeight += weight;
  }
  if (sumWeight > 0) {
    dx /= sumWeight;
    dy /= sumWeight;
  }
  let residual = 0;
  for (let i = 1; i < translations.length; i++) {
    residual = Math.max(
      residual,
      Math.hypot(translations[i].x - translations[0].x, translations[i].y - translations[0].y)
    );
  }
  return {
    scale: round4(current.scale),
    dx: round4(dx),
    dy: round4(dy),
    score: round4(current.score),
    residualPx: round4(residual),
    perTemplate: current.positions.map((position, index) => ({
      score: round4(current.scores[index] ?? 0),
      x: Math.round(position.x),
      y: Math.round(position.y)
    }))
  };
}
var maskCache = /* @__PURE__ */ new WeakMap();
function maskFromAlpha(image, options = {}) {
  const threshold = clampNumber(Number(options.threshold ?? 32), 0, 255);
  const mode = options.mode ?? "body-core";
  const key = `${mode}:${threshold}`;
  let bucket = maskCache.get(image);
  if (!bucket) {
    bucket = /* @__PURE__ */ new Map();
    maskCache.set(image, bucket);
  }
  const hit = bucket.get(key);
  if (hit) return hit;
  const data = new Uint8Array(image.width * image.height);
  for (let i = 0, p = 3; i < data.length; i++, p += 4) {
    data[i] = image.rgba[p] > threshold ? 1 : 0;
  }
  let mask = { width: image.width, height: image.height, data };
  if (mode === "body-core") mask = erodeMask(largestComponent(mask), 1);
  bucket.set(key, mask);
  return mask;
}
function largestComponent(mask) {
  const { width, height, data } = mask;
  const out = new Uint8Array(width * height);
  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let bestCount = 0;
  let bestSeed = -1;
  for (let start = 0; start < data.length; start++) {
    if (data[start] !== 1 || visited[start] === 1) continue;
    let top2 = 0;
    let count = 0;
    stack[top2++] = start;
    visited[start] = 1;
    while (top2 > 0) {
      const index = stack[--top2];
      count++;
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0) {
        const left = index - 1;
        if (data[left] === 1 && visited[left] === 0) {
          visited[left] = 1;
          stack[top2++] = left;
        }
      }
      if (x + 1 < width) {
        const right = index + 1;
        if (data[right] === 1 && visited[right] === 0) {
          visited[right] = 1;
          stack[top2++] = right;
        }
      }
      if (y > 0) {
        const up = index - width;
        if (data[up] === 1 && visited[up] === 0) {
          visited[up] = 1;
          stack[top2++] = up;
        }
      }
      if (y + 1 < height) {
        const down = index + width;
        if (data[down] === 1 && visited[down] === 0) {
          visited[down] = 1;
          stack[top2++] = down;
        }
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestSeed = start;
    }
  }
  if (bestSeed < 0) return { width, height, data: out };
  let top = 0;
  stack[top++] = bestSeed;
  out[bestSeed] = 1;
  while (top > 0) {
    const index = stack[--top];
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0 && data[index - 1] === 1 && out[index - 1] === 0) {
      out[index - 1] = 1;
      stack[top++] = index - 1;
    }
    if (x + 1 < width && data[index + 1] === 1 && out[index + 1] === 0) {
      out[index + 1] = 1;
      stack[top++] = index + 1;
    }
    if (y > 0 && data[index - width] === 1 && out[index - width] === 0) {
      out[index - width] = 1;
      stack[top++] = index - width;
    }
    if (y + 1 < height && data[index + width] === 1 && out[index + width] === 0) {
      out[index + width] = 1;
      stack[top++] = index + width;
    }
  }
  return { width, height, data: out };
}
function erodeMask(mask, iterations = 1) {
  let current = mask;
  for (let round = 0; round < Math.max(0, Math.round(iterations)); round++) {
    const { width, height, data } = current;
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        if (data[index] !== 1) continue;
        if (x === 0 || y === 0 || x + 1 === width || y + 1 === height) continue;
        if (data[index - 1] === 1 && data[index + 1] === 1 && data[index - width] === 1 && data[index + width] === 1) {
          out[index] = 1;
        }
      }
    }
    current = { width, height, data: out };
  }
  return current;
}
function resampleMask(mask, scale) {
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`\u91CD\u91C7\u6837\u6BD4\u4F8B\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${scale}\uFF09`);
  if (Math.abs(scale - 1) < 1e-9) return mask;
  const w = Math.max(1, Math.round(mask.width * scale));
  const h = Math.max(1, Math.round(mask.height * scale));
  const data = new Uint8Array(w * h);
  const sx = mask.width / w;
  const sy = mask.height / h;
  if (scale > 1) {
    for (let y = 0; y < h; y++) {
      const yy = clampNumber(Math.round((y + 0.5) * sy - 0.5), 0, mask.height - 1);
      for (let x = 0; x < w; x++) {
        const xx = clampNumber(Math.round((x + 0.5) * sx - 0.5), 0, mask.width - 1);
        data[y * w + x] = mask.data[yy * mask.width + xx];
      }
    }
    return { width: w, height: h, data };
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.min(mask.height, Math.floor((y + 1) * sy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.min(mask.width, Math.floor((x + 1) * sx)));
      let on = 0;
      let total = 0;
      for (let yy = y0; yy < y1; yy++) {
        const row = yy * mask.width;
        for (let xx = x0; xx < x1; xx++) {
          total++;
          if (mask.data[row + xx] === 1) on++;
        }
      }
      data[y * w + x] = total > 0 && on * 2 >= total ? 1 : 0;
    }
  }
  return { width: w, height: h, data };
}
function downsampleMask(mask, factor) {
  const f = Math.max(1, Math.round(factor));
  return f === 1 ? mask : resampleMask(mask, 1 / f);
}
function maskStats(points) {
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < points.count; i++) {
    sx += points.xs[i];
    sy += points.ys[i];
  }
  const area = points.count;
  return { cx: area > 0 ? sx / area : 0, cy: area > 0 ? sy / area : 0, area };
}
function sparsifyPoints(points, stride) {
  const step = Math.max(1, Math.round(stride));
  if (step === 1 || points.count === 0) return points;
  const count = Math.floor(points.count / step);
  if (count === 0) return points;
  const xs = new Int32Array(count);
  const ys = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    xs[i] = points.xs[i * step];
    ys[i] = points.ys[i * step];
  }
  return { xs, ys, count, area: points.area };
}
function pointsCapped(points, target) {
  if (points.count <= target) return points;
  return sparsifyPoints(points, Math.ceil(points.count / target));
}
function iouAt(target, points, offsetX, offsetY, targetArea) {
  let inter = 0;
  for (let i = 0; i < points.count; i++) {
    const x = points.xs[i] + offsetX;
    const y = points.ys[i] + offsetY;
    if (x < 0 || y < 0 || x >= target.width || y >= target.height) continue;
    if (target.data[y * target.width + x] === 1) inter++;
  }
  const scale = points.count > 0 ? points.area / points.count : 1;
  const intersect = inter * scale;
  const union = points.area + targetArea - intersect;
  return union > 0 ? intersect / union : 0;
}
function bestOffsetAround(target, points, targetArea, center, radius) {
  let best = {
    iou: iouAt(target, points, center.x, center.y, targetArea),
    offset: center
  };
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      const iou = iouAt(target, points, center.x + dx, center.y + dy, targetArea);
      if (iou > best.iou) best = { iou, offset: { x: center.x + dx, y: center.y + dy } };
    }
  }
  return best;
}
function fitSilhouetteFrame(reference, frame, options = {}) {
  const mode = options.mask === "raw" ? "raw" : "body-core";
  const threshold = options.alphaThreshold;
  const refMask = maskFromAlpha(reference, { ...threshold === void 0 ? {} : { threshold }, mode });
  const frameMask = maskFromAlpha(frame, { ...threshold === void 0 ? {} : { threshold }, mode });
  const refPointsFull = maskPoints(refMask);
  const framePointsFull = maskPoints(frameMask);
  if (refPointsFull.area === 0) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u53C2\u8003\u5E27\u7684\u526A\u5F71\u662F\u7A7A\u7684\uFF08alpha \u9608\u503C\u4EE5\u4E0A\u7684\u50CF\u7D20\u4E3A 0\uFF09" };
  }
  if (framePointsFull.area === 0) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u76EE\u6807\u5E27\u7684\u526A\u5F71\u662F\u7A7A\u7684\uFF08\u6CA1\u62A0\u56FE\uFF1F\uFF09" };
  }
  const grid = scaleGrid(options.scale, { min: 0.85, max: 1.15, step: 0.05 }, 9);
  const factor = Math.min(4, Math.max(1, Math.floor(Math.min(frame.width, frame.height) / 64)));
  const refSmall = downsampleMask(refMask, factor);
  const frameSmall = downsampleMask(frameMask, factor);
  const frameSmallPoints = maskPoints(frameSmall);
  const frameSmallStats = maskStats(frameSmallPoints);
  let best;
  for (const scale of grid) {
    const scaled = resampleMask(refSmall, scale);
    const full = maskPoints(scaled);
    if (full.area === 0) continue;
    const points = pointsCapped(full, 4e3);
    const stats = maskStats(full);
    const center = {
      x: Math.round(frameSmallStats.cx - stats.cx),
      y: Math.round(frameSmallStats.cy - stats.cy)
    };
    const hit = bestOffsetAround(frameSmall, points, frameSmallPoints.area, center, 8);
    if (!best || hit.iou > best.iou) best = { iou: hit.iou, scale, offset: hit.offset };
  }
  if (!best) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u5C3A\u5EA6\u7F51\u683C\u91CC\u6CA1\u6709\u4E00\u6863\u80FD\u7B97\u51FA\u526A\u5F71\uFF08\u53C2\u8003\u5E27\u7684\u63A9\u819C\u662F\u7A7A\u7684\uFF1F\uFF09" };
  }
  if (best.iou < 0.5) {
    const coarse = downsampleMask(refMask, 8);
    const target = downsampleMask(frameMask, 8);
    const targetPoints = maskPoints(target);
    const scaled = resampleMask(coarse, best.scale);
    const points = pointsCapped(maskPoints(scaled), 4e3);
    if (points.area > 0 && scaled.width <= target.width && scaled.height <= target.height) {
      let sweep2;
      for (let y = 0; y + scaled.height <= target.height; y += 2) {
        for (let x = 0; x + scaled.width <= target.width; x += 2) {
          const iou = iouAt(target, points, x, y, targetPoints.area);
          if (!sweep2 || iou > sweep2.iou) sweep2 = { iou, offset: { x: x * 2, y: y * 2 } };
        }
      }
      if (sweep2) best = { iou: sweep2.iou, scale: best.scale, offset: sweep2.offset };
    }
  }
  const gridStep = grid.length > 1 ? grid[1] - grid[0] : 0.05;
  const probe = (scale, center, radius) => {
    if (!(scale > 0.1) || scale > 4) return void 0;
    const scaled = resampleMask(refMask, scale);
    const full = maskPoints(scaled);
    if (full.area === 0) return void 0;
    const hit = bestOffsetAround(frameMask, pointsCapped(full, 3e4), framePointsFull.area, center, radius);
    return { iou: hit.iou, offset: hit.offset, full };
  };
  const centerFull = { x: best.offset.x * factor, y: best.offset.y * factor };
  const sweep = [];
  for (let k = -2; k <= 2; k++) {
    const found = probe(round4(best.scale + k * gridStep / 2), centerFull, 3);
    if (found) sweep.push({ scale: round4(best.scale + k * gridStep / 2), ...found });
  }
  if (sweep.length === 0) {
    const fallback = probe(best.scale, centerFull, 4);
    if (!fallback) {
      return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u539F\u5206\u8FA8\u7387\u4E0A\u7B97\u4E0D\u51FA\u526A\u5F71\uFF08\u53C2\u8003\u5E27\u7684\u63A9\u819C\u662F\u7A7A\u7684\uFF1F\uFF09" };
    }
    sweep.push({ scale: best.scale, ...fallback });
  }
  sweep.sort((a, b) => b.iou - a.iou);
  let winner = sweep[0];
  const peak = refineScaleParabola(sweep.map((one3) => ({ scale: one3.scale, score: one3.iou })));
  if (peak !== void 0 && Math.abs(peak - winner.scale) > 1e-6) {
    const polished = probe(round4(peak), winner.offset, 2);
    if (polished && polished.iou >= winner.iou - 5e-3) {
      winner = { scale: round4(peak), ...polished };
    }
  }
  const exact = iouAt(frameMask, winner.full, winner.offset.x, winner.offset.y, framePointsFull.area);
  return {
    iou: round4(exact),
    scale: round4(winner.scale),
    dx: winner.offset.x,
    dy: winner.offset.y
  };
}
function featureConfidence(score, residualPx) {
  if (score >= 0.9 && residualPx < 2) return { confidence: "high" };
  if (score >= 0.9) {
    return {
      confidence: "medium",
      reason: `\u4E24\u4E2A\u6A21\u677F\u5404\u81EA\u53CD\u63A8\u7684\u5E73\u79FB\u5DEE ${round4(residualPx)}px \u2265 2px\uFF1A\u7279\u5F81\u53EF\u80FD\u88AB\u906E\u6321/\u5F62\u53D8\uFF0C\u951A\u70B9\u8981\u62FF\u8BED\u4E49\u70B9\u590D\u6838`
    };
  }
  if (score >= 0.8) {
    return {
      confidence: "medium",
      reason: `\u5206\u503C ${round4(score)} \u843D\u5728 0.80~0.90\uFF1A\u4E0E\u8BED\u4E49\u70B9\u4EA4\u53C9\u9A8C\u8BC1\uFF0C\u5DEE >3px \u4EE5\u8BED\u4E49\u70B9\u4E3A\u51C6`
    };
  }
  return { confidence: "low", reason: `\u5206\u503C ${round4(score)} < 0.80\uFF1A\u7279\u5F81\u6CA1\u5BF9\u4E0A\uFF0C\u522B\u7528\u8FD9\u4E2A\u7ED3\u679C` };
}
function silhouetteConfidence(iou) {
  if (iou >= 0.9) return { confidence: "high", anchorSource: "silhouette" };
  if (iou >= 0.75) {
    return {
      confidence: "medium",
      anchorSource: "semantic-required",
      reason: `IoU ${round4(iou)} \u5728 0.75~0.90\uFF1A\u53EA\u91C7\u7528 scale\uFF0C\u951A\u70B9\u5FC5\u987B\u8D70\u8BED\u4E49\u70B9\uFF08transferredAnchor \u4EC5\u4F9B\u53C2\u8003\uFF09`
    };
  }
  return {
    confidence: "low",
    anchorSource: null,
    reason: `IoU ${round4(iou)} < 0.75\uFF1A\u8FD9\u6BB5\u52A8\u753B\u91CC\u6CA1\u6709\u59FF\u52BF\u63A5\u8FD1\u7684\u5E27\uFF0C\u526A\u5F71\u53EA\u4F5C\u53C2\u8003\uFF0C\u951A\u70B9\u5168\u7A0B\u8D70\u8BED\u4E49\u70B9`
  };
}
function transferAnchor(input) {
  const refX = clampNumber(input.anchorX, 0, 1) * input.refWidth;
  const refY = (1 - clampNumber(input.anchorY, 0, 1)) * input.refHeight;
  const targetX = refX * input.scale + input.dx;
  const targetY = refY * input.scale + input.dy;
  const anchorX = input.width > 0 ? targetX / input.width : 0;
  const anchorY = input.height > 0 ? 1 - targetY / input.height : 0;
  return {
    anchorX: round4(anchorX),
    anchorY: round4(anchorY),
    anchorYTopDown: round4(1 - anchorY)
  };
}

// src/sprite/loop.ts
var LOOP_DOWNSAMPLE_FACTOR = 4;
var LOOP_MASK_MODES = ["body-core", "none"];
var LOOP_ALPHA_THRESHOLD = 32;
var lumaCache = /* @__PURE__ */ new WeakMap();
function lumaOf(image) {
  const hit = lumaCache.get(image);
  if (hit) return hit;
  const { width, height, rgba } = image;
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const alpha = rgba[p + 3];
    if (alpha === 0) {
      data[i] = 0;
      continue;
    }
    const luma = Math.round((299 * rgba[p] + 587 * rgba[p + 1] + 114 * rgba[p + 2]) / 1e3);
    data[i] = alpha === 255 ? luma : Math.round(luma * alpha / 255);
  }
  lumaCache.set(image, data);
  return data;
}
function fullMask(width, height) {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  return { width: w, height: h, data: new Uint8Array(w * h).fill(1) };
}
function bodyCoreMask(image, alphaThreshold = LOOP_ALPHA_THRESHOLD) {
  return maskFromAlpha(image, { threshold: alphaThreshold, mode: "body-core" });
}
function frameDiff(a, b, mask, width, height) {
  const w = Math.floor(Number(width ?? a.width));
  const h = Math.floor(Number(height ?? a.height));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw new Error(`\u6BD4\u8F83\u533A\u57DF\u5FC5\u987B\u662F\u6B63\u6570\u5C3A\u5BF8\uFF08\u6536\u5230 ${String(width)}x${String(height)}\uFF09`);
  }
  if (a.width < w || a.height < h) throw new Error(`\u5E27 a \u662F ${a.width}x${a.height}\uFF0C\u88C5\u4E0D\u4E0B ${w}x${h} \u7684\u6BD4\u8F83\u533A\u57DF`);
  if (b.width < w || b.height < h) throw new Error(`\u5E27 b \u662F ${b.width}x${b.height}\uFF0C\u88C5\u4E0D\u4E0B ${w}x${h} \u7684\u6BD4\u8F83\u533A\u57DF`);
  if (mask.width < w || mask.height < h) {
    throw new Error(`\u63A9\u819C\u662F ${mask.width}x${mask.height}\uFF0C\u6BD4\u6BD4\u8F83\u533A\u57DF ${w}x${h} \u5C0F\uFF08\u63A9\u819C\u8981\u8DDF\u5E27\u540C\u5C3A\u5BF8\uFF09`);
  }
  const la = lumaOf(a);
  const lb = lumaOf(b);
  if (la.length < a.width * a.height || lb.length < b.width * b.height) {
    throw new Error("\u4EAE\u5EA6\u56FE\u5C3A\u5BF8\u4E0E\u50CF\u7D20\u56FE\u5BF9\u4E0D\u4E0A");
  }
  const rowSum = new Int32Array(h);
  let covered = 0;
  for (let y = 0; y < h; y++) {
    const maskRow = y * mask.width;
    const rowA = y * a.width;
    const rowB = y * b.width;
    let sum = 0;
    for (let x = 0; x < w; x++) {
      if (mask.data[maskRow + x] !== 1) continue;
      sum += Math.abs(la[rowA + x] - lb[rowB + x]);
      covered++;
    }
    rowSum[y] = sum;
  }
  if (covered === 0) {
    throw new Error('\u63A9\u819C\u91CC\u4E00\u4E2A\u524D\u666F\u50CF\u7D20\u90FD\u6CA1\u6709\uFF1A\u5148\u7528 bodyCoreMask \u9020\u4E00\u5F20\uFF0C\u6216\u6362 mask:"none"\uFF08\u6574\u5E45\uFF09');
  }
  let total = 0;
  for (let y = 0; y < h; y++) total += rowSum[y];
  return round4(total / covered);
}
function downsample(img, factor = LOOP_DOWNSAMPLE_FACTOR) {
  const f = Math.max(1, Math.round(Number(factor)));
  const src = img.rgba;
  if (f === 1) {
    return { width: img.width, height: img.height, rgba: src.slice(), mask: maskFromAlpha(img, { mode: "raw" }) };
  }
  const w = Math.max(1, Math.floor(img.width / f));
  const h = Math.max(1, Math.floor(img.height / f));
  const rgba = new Uint8Array(w * h * 4);
  const maskData = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const yStart = y * f;
    const yEnd = Math.min(img.height, yStart + f);
    for (let x = 0; x < w; x++) {
      const xStart = x * f;
      const xEnd = Math.min(img.width, xStart + f);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let yy = yStart; yy < yEnd; yy++) {
        let p = (yy * img.width + xStart) * 4;
        for (let xx = xStart; xx < xEnd; xx++, p += 4) {
          r += src[p];
          g += src[p + 1];
          b += src[p + 2];
          a += src[p + 3];
          n++;
        }
      }
      const at = y * w + x;
      const q = at * 4;
      if (n === 0) continue;
      rgba[q] = Math.round(r / n);
      rgba[q + 1] = Math.round(g / n);
      rgba[q + 2] = Math.round(b / n);
      rgba[q + 3] = Math.round(a / n);
      maskData[at] = a / n > LOOP_ALPHA_THRESHOLD ? 1 : 0;
    }
  }
  return { width: w, height: h, rgba, mask: { width: w, height: h, data: maskData } };
}
var maskCache2 = /* @__PURE__ */ new WeakMap();
function downsampleMask2(mask, factor = LOOP_DOWNSAMPLE_FACTOR) {
  const f = Math.max(1, Math.round(Number(factor)));
  if (f === 1) return mask;
  let bucket = maskCache2.get(mask);
  if (!bucket) {
    bucket = /* @__PURE__ */ new Map();
    maskCache2.set(mask, bucket);
  }
  const hit = bucket.get(f);
  if (hit) return hit;
  const w = Math.max(1, Math.floor(mask.width / f));
  const h = Math.max(1, Math.floor(mask.height / f));
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const yStart = y * f;
    const yEnd = Math.min(mask.height, yStart + f);
    for (let x = 0; x < w; x++) {
      const xStart = x * f;
      const xEnd = Math.min(mask.width, xStart + f);
      let on = 0;
      let n = 0;
      for (let yy = yStart; yy < yEnd; yy++) {
        const row = yy * mask.width;
        for (let xx = xStart; xx < xEnd; xx++) {
          if (mask.data[row + xx] === 1) on++;
          n++;
        }
      }
      data[y * w + x] = n > 0 && on * 2 >= n ? 1 : 0;
    }
  }
  const out = { width: w, height: h, data };
  bucket.set(f, out);
  return out;
}
function autocorrelation(frames, mask, opts = {}) {
  const n = frames.length;
  if (n < 4) throw new Error(`\u81EA\u76F8\u5173\u81F3\u5C11\u8981 4 \u5E27\uFF08\u6536\u5230 ${n} \u5E27\uFF09\uFF1A\u5E27\u592A\u5C11\u91CF\u4E0D\u51FA\u5468\u671F`);
  const lo = Math.max(1, Math.floor(Number(opts.lo ?? 1)));
  const hi = Math.min(n - 1, Math.floor(Number(opts.hi ?? Math.max(2, Math.floor(n / 2)))));
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) throw new Error(`\u626B\u63CF\u533A\u95F4\u4E0D\u662F\u6570\u5B57\uFF1Alo=${String(opts.lo)} hi=${String(opts.hi)}`);
  if (lo > hi) throw new Error(`\u626B\u63CF\u533A\u95F4\u662F\u7A7A\u7684\uFF1Alo=${lo} > hi=${hi}\uFF08\u5E27\u6570 ${n}\uFF09`);
  const out = [];
  for (let L = lo; L <= hi; L++) {
    let sum = 0;
    let pairs = 0;
    for (let i = 0; i + L < n; i++) {
      sum += frameDiff(frames[i], frames[i + L], mask);
      pairs++;
    }
    out.push({ L, score: pairs > 0 ? round4(sum / pairs) : Number.POSITIVE_INFINITY });
  }
  return out;
}
function pickPeriod(curve, opts = {}) {
  if (!Array.isArray(curve) || curve.length === 0) {
    throw new Error("\u66F2\u7EBF\u662F\u7A7A\u7684\uFF1A\u6CA1\u6709\u5019\u9009\u5468\u671F\u5C31\u6CA1\u6CD5\u6311\uFF08\u5148\u8DD1 autocorrelation\uFF09");
  }
  for (const point of curve) {
    if (!Number.isFinite(point?.L) || !Number.isFinite(point?.score)) {
      throw new Error(`\u81EA\u76F8\u5173\u8868\u91CC\u6709\u975E\u6570\u5B57\u9879\uFF1A${JSON.stringify(point)}`);
    }
  }
  const points = [...curve].sort((a, b) => a.L - b.L);
  const dominanceRatio = Number(opts.dominanceRatio ?? 0.85);
  const sharpnessThreshold = Number(opts.sharpnessThreshold ?? 0.1);
  const refineRadius = Math.max(1, Math.round(Number(opts.refineRadius ?? 1)));
  const tieTolerance = Math.max(0, Number(opts.tieTolerance ?? 0.02));
  let best = points[0];
  for (const point of points) if (point.score < best.score) best = point;
  let chosen = best;
  for (const point of points) {
    if (point.L >= chosen.L) continue;
    if (best.L % point.L !== 0) continue;
    if (point.score <= best.score * (1 + tieTolerance)) chosen = point;
  }
  const neighbors = points.filter(
    (point) => point.L !== chosen.L && Math.abs(point.L - chosen.L) <= refineRadius
  );
  if (neighbors.length === 0) {
    return {
      L: chosen.L,
      score: round4(chosen.score),
      sharpness: 0,
      confidence: "low",
      reason: `\u66F2\u7EBF\u53EA\u6709 L=${chosen.L} \u4E00\u4E2A\u5019\u9009\uFF0C\u6CA1\u6CD5\u5224\u65AD\u5468\u671F\u6E05\u6670\u5EA6\uFF08\u626B\u63CF\u533A\u95F4\u592A\u7A84\uFF09`
    };
  }
  const neighborMin = Math.min(...neighbors.map((point) => point.score));
  const sharpness = neighborMin > 0 ? (neighborMin - chosen.score) / neighborMin : 0;
  const dominance = neighborMin > 0 ? chosen.score / neighborMin : chosen.score > 0 ? 1 : 0;
  const dominantOk = dominance < dominanceRatio;
  const sharpOk = sharpness > sharpnessThreshold;
  const confidence = dominantOk && sharpOk ? "high" : dominantOk || sharpOk ? "medium" : "low";
  if (confidence !== "low") {
    return { L: chosen.L, score: round4(chosen.score), sharpness: round4(sharpness), confidence };
  }
  return {
    L: chosen.L,
    score: round4(chosen.score),
    sharpness: round4(sharpness),
    confidence,
    reason: `\u66F2\u7EBF\u5E73\u7F13\uFF1A\u6700\u4F18 L=${chosen.L} \u5206\u6570 ${round4(chosen.score)}\uFF0C\u90BB\u5C45\u6700\u4F4E ${round4(neighborMin)}\uFF0C\u53EA\u5DEE ${(sharpness * 100).toFixed(1)}%\uFF08\u8981 <${dominanceRatio}\xD7 \u90BB\u5C45\u4E14\u9510\u5EA6 >${(sharpnessThreshold * 100).toFixed(0)}% \u624D\u7B97\u6E05\u6670\uFF09\u2192 \u52A8\u4F5C\u672C\u8EAB\u4E0D\u4E25\u683C\u5468\u671F\uFF0C\u5EFA\u8BAE\u6309\u4E00\u6B21\u6027\u52A8\u4F5C\u5904\u7406`
  };
}
function suggestFps(periodFrames, preFps, targetMultiples = [24, 48]) {
  const L = Number(periodFrames);
  const fpsPre = Number(preFps);
  if (!Number.isFinite(L) || L <= 0) throw new Error(`\u5468\u671F\u5E27\u6570\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${String(periodFrames)}\uFF09`);
  if (!Number.isFinite(fpsPre) || fpsPre <= 0) throw new Error(`\u9884\u91C7\u6837\u5E27\u7387\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${String(preFps)}\uFF09`);
  const wanted = (Array.isArray(targetMultiples) ? targetMultiples : []).map((value) => Math.floor(Number(value))).filter((value) => Number.isFinite(value) && value >= 2);
  if (wanted.length === 0) throw new Error("targetMultiples \u91CC\u6CA1\u6709\u53EF\u7528\u7684\u76EE\u6807\u5E27\u6570\uFF08\u81F3\u5C11\u7ED9\u4E00\u4E2A \u22652 \u7684\u6574\u6570\uFF0C\u4F8B\u5982 [24,48]\uFF09");
  const periodSec = L / fpsPre;
  let bestT = wanted[0];
  let bestGap = Math.abs(bestT / periodSec - fpsPre);
  for (const T of wanted) {
    const gap = Math.abs(T / periodSec - fpsPre);
    if (gap < bestGap - 1e-9 || Math.abs(gap - bestGap) <= 1e-9 && T < bestT) {
      bestT = T;
      bestGap = gap;
    }
  }
  return { targetFrames: bestT, fps: round4(bestT / periodSec), periodSec: round4(periodSec) };
}
function closureOf(firstLastDiff, adjacentDiff, tolerance = 0.5) {
  const firstLast = Number(firstLastDiff);
  const adjacent = Number(adjacentDiff);
  if (!Number.isFinite(firstLast) || !Number.isFinite(adjacent)) {
    throw new Error(`\u95ED\u5408\u5EA6\u9700\u8981\u4E24\u4E2A\u6709\u9650\u6570\uFF08\u6536\u5230 ${String(firstLastDiff)} / ${String(adjacentDiff)}\uFF09`);
  }
  const ok = adjacent > 0 ? Math.abs(firstLast - adjacent) / adjacent < tolerance : firstLast <= 0;
  return { firstLastDiff: round4(firstLast), adjacentDiff: round4(adjacent), ok };
}
function maskArea(mask) {
  let area = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 1) area++;
  return area;
}
function multipleSuspectWarning(periodFrames, fullScore, divisor, divisorScore, lowerBound, fps) {
  const candidate = Math.round(periodFrames / divisor);
  if (!Number.isFinite(candidate) || candidate < 4) return null;
  if (candidate >= lowerBound) return null;
  if (!(fullScore >= 0)) return null;
  if (!(divisorScore < fullScore * 1.2)) return null;
  const sec = (candidate / (fps > 0 ? fps : 12)).toFixed(2);
  return `\u5468\u671F\u53EF\u80FD\u662F ${divisor} \u500D\uFF1AL=${candidate}\uFF08\u7EA6 ${sec}s\uFF09\u7684\u5206\u6570 ${divisorScore.toFixed(2)} \u4E0E L=${periodFrames}\uFF08${fullScore.toFixed(2)}\uFF09\u63A5\u8FD1\uFF0C\u4F46\u5B83\u88AB\u626B\u63CF\u4E0B\u754C\uFF08L\u2265${lowerBound}\uFF09\u6321\u4F4F\u4E86\u6CA1\u53C2\u9009\u3002\u5982\u679C\u8FD9\u6BB5\u52A8\u4F5C\u7528 ${sec}s \u5C31\u80FD\u95ED\u4E00\u6B21\uFF0C\u628A loop.minPeriodSec \u8C03\u5230 \u2264${sec} \u91CD\u626B\u3002`;
}
function scanRangeFor(frames, preFps, minPeriodSec) {
  const n = Math.max(4, Math.floor(frames));
  const fps = Number(preFps) > 0 ? Number(preFps) : 12;
  const wantedLo = Math.max(2, Math.round(Number(minPeriodSec ?? 2) * fps));
  const half = Math.max(2, Math.floor(n / 2));
  const maxLo = Math.max(2, n - 2);
  const lo = Math.min(wantedLo, maxLo);
  let hi = Math.min(Math.max(half, lo), n - 1);
  const warnings = [];
  if (wantedLo > maxLo) {
    warnings.push(
      `minPeriodSec=${minPeriodSec}s \xD7 ${fps}fps = L\u2265${wantedLo} \u5DF2\u8D85\u51FA\u672C\u6BB5\u53EF\u6D4B\u8303\u56F4\uFF08\u5171 ${n} \u5E27\uFF09\uFF0C\u4E0B\u754C\u88AB\u538B\u5230 L=${lo}`
    );
  }
  if (hi - lo < 2 && n - 1 > hi) {
    const widened = Math.min(n - 1, lo + Math.max(2, Math.round(lo * 0.5)));
    warnings.push(
      `\u626B\u63CF\u533A\u95F4 [${lo},${hi}] \u53EA\u6709 ${hi - lo + 1} \u4E2A\u5019\u9009\uFF0C\u81EA\u76F8\u5173\u5224\u4E0D\u51FA\u9510\u5EA6\uFF1B\u5DF2\u628A\u4E0A\u754C\u653E\u5BBD\u5230 ${widened}\uFF08\u8981\u66F4\u51C6\u5C31\u8C03\u5C0F minPeriodSec\uFF09`
    );
    hi = widened;
  }
  return { lo, hi, warnings };
}
var ONE_SHOT_ACTION = "treat-as-one-shot";
var ONE_SHOT_ACTION_TEXT = "\u5EFA\u8BAE\u6309\u4E00\u6B21\u6027\u52A8\u4F5C\u5904\u7406\uFF08\u522B\u505A\u5FAA\u73AF\u95ED\u5408\uFF09";
function lowConfidenceWarning(reason) {
  const detail = String(reason ?? "").trim() || "\u81EA\u76F8\u5173\u66F2\u7EBF\u5E73\u7F13\uFF0C\u5468\u671F\u5224\u4E0D\u6E05";
  if (detail.includes("\u4E00\u6B21\u6027\u52A8\u4F5C")) return `${detail}\uFF08confidence:"low"\uFF09`;
  return `${ONE_SHOT_ACTION_TEXT}\uFF1A${detail}`;
}
function finalizeLoopScan(input) {
  const warnings = [...input.warnings];
  const low = input.confidence === "low";
  if (low) warnings.unshift(lowConfidenceWarning(input.reason));
  const scoreCurve = [...input.curve].sort((a, b) => a.score - b.score).slice(0, 5).map((point) => ({ frames: point.L, score: point.score }));
  return {
    ok: true,
    periodFrames: input.periodFrames,
    periodSec: round4(input.periodFrames / input.fps),
    suggestedFps: input.suggested.fps,
    targetFrames: input.suggested.targetFrames,
    scoreCurve,
    closureScore: input.closureScore,
    confidence: input.confidence,
    ...input.reason ? { reason: input.reason } : {},
    ...low ? { suggestedAction: ONE_SHOT_ACTION } : {},
    warnings,
    scanned: input.scanned,
    elapsedMs: input.elapsedMs
  };
}

// src/sprite/types.ts
var KEY_PARAM_KEYS = [
  "mode",
  "colorHex",
  "intensity",
  "feather",
  "cleanup",
  "softness",
  "despill",
  "greenToAlpha",
  "aggressive",
  "autoPlate",
  "advIntensity",
  "advFeather"
];
var SCAN_CHANNELS = ["r", "g", "b", "alpha", "luma", "blue-minus-red", "saturation", "whiteness"];
var SCAN_OPS = [">", ">=", "<", "<="];
var SCAN_AGGREGATES = ["min", "max", "median", "mode"];
var PIXEL_SOURCES = ["keyed", "raw"];

// src/sprite/scan.ts
var MARGIN_SCALE = 63.75;
var MAX_SCAN_COLUMNS = 200;
var MIN_RUN_FLOOR = 8;
var WHITENESS_MAX_SATURATION = 25;
var WHITENESS_MIN_LUMA = 210;
function frameDimsOf(grid) {
  const width = grid ? toNum(grid.width) : Number.NaN;
  const height = grid ? toNum(grid.height) : Number.NaN;
  if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) return null;
  return { width, height };
}
var clamp01 = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
var round3 = (value) => Math.round(value * 1e3) / 1e3;
function toNum(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : Number.NaN;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }
  return Number.NaN;
}
function channelValue(rgba, channel) {
  const r = Number(rgba[0]);
  const g = Number(rgba[1]);
  const b = Number(rgba[2]);
  const a = Number(rgba[3]);
  switch (channel) {
    case "r":
      return r;
    case "g":
      return g;
    case "b":
      return b;
    case "alpha":
      return a;
    case "luma":
      return 0.299 * r + 0.587 * g + 0.114 * b;
    case "blue-minus-red":
      return b - r;
    case "saturation":
      return Math.max(r, g, b) - Math.min(r, g, b);
    /* 白 = 低饱和 + 高亮度：够白返回 luma（亮度仍可当阈值用），不够白返回 0
       （0 永远过不了 `op:">", value:0`，也就不会被 `>` 阈值误判成白）。 */
    case "whiteness": {
      const saturation = Math.max(r, g, b) - Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      return saturation < WHITENESS_MAX_SATURATION && luma > WHITENESS_MIN_LUMA ? luma : 0;
    }
    default:
      return Number.NaN;
  }
}
function compareOp(value, op, target) {
  if (!Number.isFinite(value) || !Number.isFinite(target)) return false;
  switch (op) {
    case ">":
      return value > target;
    case ">=":
      return value >= target;
    case "<":
      return value < target;
    case "<=":
      return value <= target;
    default:
      return false;
  }
}
function normalizeProbe(raw) {
  if (!raw || typeof raw !== "object") {
    return { probe: null, reason: "probe \u7F3A\u5931\uFF1A\u8981 {channel, op, value}\uFF08\u53EF\u9009 minRun\uFF09" };
  }
  const spec = raw;
  const channel = typeof spec.channel === "string" ? spec.channel.trim() : "";
  if (!SCAN_CHANNELS.includes(channel)) {
    return { probe: null, reason: "channel \u4E0D\u652F\u6301\uFF1A" + (channel || "(\u7A7A)") + "\uFF08\u53EF\u7528 " + SCAN_CHANNELS.join(" / ") + "\uFF09" };
  }
  const op = typeof spec.op === "string" ? spec.op.trim() : "";
  if (!SCAN_OPS.includes(op)) {
    return { probe: null, reason: "op \u4E0D\u652F\u6301\uFF1A" + (op || "(\u7A7A)") + "\uFF08\u53EF\u7528 " + SCAN_OPS.join(" ") + "\uFF09" };
  }
  const value = toNum(spec.value);
  if (Number.isNaN(value)) {
    return { probe: null, reason: "value \u5FC5\u987B\u662F\u6570\u5B57\uFF08\u6536\u5230 " + String(spec.value) + "\uFF09" };
  }
  const minRun = Number.isNaN(toNum(spec.minRun)) ? 1 : Math.max(1, Math.round(toNum(spec.minRun)));
  return { probe: { channel, op, value, minRun } };
}
function resolveYRange(grid, req) {
  const dims = frameDimsOf(grid);
  if (!dims) return { range: null, reason: "\u5E27\u5C3A\u5BF8\u65E0\u6548\uFF08width/height \u5FC5\u987B\u4E3A\u6B63\uFF09" };
  const height = dims.height;
  const fromRaw = toNum(req ? req.fromY : void 0);
  const toRaw = toNum(req ? req.toY : void 0);
  const fromY = Number.isNaN(fromRaw) ? 0 : Math.round(fromRaw);
  const toY = Number.isNaN(toRaw) ? height - 1 : Math.round(toRaw);
  if (toY < fromY) {
    return { range: null, reason: "toY(" + toY + ") \u5C0F\u4E8E fromY(" + fromY + ")\uFF0C\u626B\u63CF\u533A\u95F4\u4E3A\u7A7A" };
  }
  if (fromY > height - 1 || toY < 0) {
    return { range: null, reason: "\u626B\u63CF\u533A\u95F4 y=[" + fromY + "," + toY + "] \u6574\u6BB5\u843D\u5728\u5E27\u5916\uFF08\u5E27\u9AD8 " + height + "\uFF09" };
  }
  const y0 = Math.max(0, fromY);
  const y1 = Math.min(height - 1, toY);
  return { range: { fromY: y0, toY: y1, clipped: y0 !== fromY || y1 !== toY } };
}
var condText = (probe) => probe.channel + " " + probe.op + " " + String(probe.value);
var COLUMNS_SYNTAX_HINT = '\u5408\u6CD5\u5199\u6CD5\u53EA\u6709\u4E24\u79CD\uFF1A\u50CF\u7D20\u6570\u7EC4 [200,260,320,380]\uFF1B\u6216\u6BD4\u4F8B\u5B57\u7B26\u4E32 "0.30..0.70 step 0.05"\uFF08a / b / step \u4E09\u4E2A\u6570\u90FD\u662F**\u5E27\u5BBD\u7684\u6BD4\u4F8B**\uFF0C\u4E0D\u662F\u50CF\u7D20\uFF1Bstep \u5FC5\u987B\u5199\uFF0C\u4E0D\u80FD\u7701\uFF09';
function recommendMinRun(frameHeight) {
  const height = toNum(frameHeight);
  if (!Number.isFinite(height) || height <= 0) return MIN_RUN_FLOOR;
  const raw = Math.round(height * 0.2);
  return Math.max(MIN_RUN_FLOOR, Math.ceil(raw / 5) * 5);
}
function normalizeAggregate(raw, fallback = "median") {
  if (raw === void 0 || raw === null || raw === "") return fallback;
  const text = typeof raw === "string" ? raw.trim() : "";
  return SCAN_AGGREGATES.includes(text) ? text : null;
}
function aggregateValues(values, aggregate) {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  switch (aggregate) {
    case "min":
      return sorted[0];
    case "max":
      return sorted[sorted.length - 1];
    case "median": {
      const n = sorted.length;
      if (n % 2 === 1) return sorted[(n - 1) / 2];
      return Math.round((sorted[n / 2 - 1] + sorted[n / 2]) / 2);
    }
    case "mode": {
      const counts = /* @__PURE__ */ new Map();
      for (const value of sorted) counts.set(value, (counts.get(value) || 0) + 1);
      let best = sorted[0];
      let bestCount = 0;
      for (const value of sorted) {
        const count = counts.get(value) || 0;
        if (count > bestCount) {
          best = value;
          bestCount = count;
        }
      }
      return best;
    }
    default:
      return Number.NaN;
  }
}
function parseColumnsSpec(raw, frameWidth) {
  const width = toNum(frameWidth);
  if (Number.isNaN(width) || width <= 0) return { columns: null, reason: "\u5E27\u5BBD\u65E0\u6548\uFF08width \u5FC5\u987B\u4E3A\u6B63\uFF09" };
  if (Array.isArray(raw)) {
    if (raw.length === 0) return { columns: null, reason: "columns \u662F\u7A7A\u6570\u7EC4\uFF08\u81F3\u5C11\u8981\u4E00\u5217\uFF09" };
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const value = Math.round(toNum(raw[i]));
      if (Number.isNaN(value)) {
        return { columns: null, reason: "columns[" + i + "] \u4E0D\u662F\u6570\u5B57\uFF08\u6536\u5230 " + String(raw[i]) + "\uFF09" };
      }
      if (value < 0 || value > width - 1) {
        return {
          columns: null,
          reason: "columns[" + i + "]=" + value + " \u8D85\u51FA\u53EF\u7528\u5217 [0," + (width - 1) + "]\uFF08\u8FD9\u91CC\u662F**\u50CF\u7D20**\uFF1B\u8981\u6309\u6BD4\u4F8B\u5199\u8BF7\u7528\u5B57\u7B26\u4E32\u5F62\u5F0F\uFF09"
        };
      }
      out.push(value);
    }
    const uniq = [...new Set(out)].sort((a, b) => a - b);
    if (uniq.length > MAX_SCAN_COLUMNS) {
      return { columns: null, reason: "columns \u53BB\u91CD\u540E\u8FD8\u6709 " + uniq.length + " \u5217\uFF0C\u8D85\u8FC7\u4E0A\u9650 " + MAX_SCAN_COLUMNS };
    }
    return { columns: uniq };
  }
  if (typeof raw === "string") {
    const text = raw.trim();
    if (text === "") return { columns: null, reason: "columns \u662F\u7A7A\u5B57\u7B26\u4E32\u3002" + COLUMNS_SYNTAX_HINT };
    const match = /^([0-9]*\.?[0-9]+)\.\.([0-9]*\.?[0-9]+)(?:\s*step\s*([0-9]*\.?[0-9]+))?$/.exec(text);
    if (!match) return { columns: null, reason: "columns \u89E3\u6790\u4E0D\u4E86\uFF1A" + text + "\u3002" + COLUMNS_SYNTAX_HINT };
    if (match[3] === void 0) {
      return { columns: null, reason: "columns \u5B57\u7B26\u4E32\u7F3A step\uFF08\u4E0D\u77E5\u9053\u9694\u591A\u5C11\u5217\uFF09\uFF1B" + COLUMNS_SYNTAX_HINT };
    }
    const a = Number(match[1]);
    const b = Number(match[2]);
    const step = Number(match[3]);
    if (![a, b, step].every((value) => Number.isFinite(value))) {
      return { columns: null, reason: "columns \u91CC\u7684\u6570\u5B57\u89E3\u6790\u5931\u8D25\u3002" + COLUMNS_SYNTAX_HINT };
    }
    if (a < 0 || b < 0 || a > 1 || b > 1) {
      return {
        columns: null,
        reason: "a=" + a + " / b=" + b + " \u8D85\u51FA 0~1\uFF1A\u5B57\u7B26\u4E32\u91CC\u7684\u4E09\u4E2A\u6570\u662F**\u5E27\u5BBD\u7684\u6BD4\u4F8B**\uFF0C\u4E0D\u662F\u50CF\u7D20\uFF08\u50CF\u7D20\u8BF7\u7528\u6570\u7EC4\u5F62\u5F0F\uFF09"
      };
    }
    if (a > b) {
      return { columns: null, reason: "a=" + a + " \u5927\u4E8E b=" + b + '\uFF0C\u533A\u95F4\u4E3A\u7A7A\uFF08\u5199\u6210 "\u5C0F..\u5927 step s"\uFF09' };
    }
    if (!(step > 0)) return { columns: null, reason: "step=" + step + " \u5FC5\u987B\u5927\u4E8E 0\uFF08\u6309\u6BD4\u4F8B\u89E3\u91CA\uFF0C\u901A\u5E38 0.02~0.1\uFF09" };
    if (step > 1) return { columns: null, reason: "step=" + step + " \u5927\u4E8E 1\uFF1Astep \u4E5F\u662F**\u5E27\u5BBD\u7684\u6BD4\u4F8B**\uFF0C\u5FC5\u987B <= 1" };
    const startPx = Math.min(width - 1, Math.max(0, Math.round(a * width)));
    const endPx = Math.min(width - 1, Math.max(0, Math.round(b * width)));
    const stepPx = Math.max(1, Math.round(step * width));
    const span = endPx - startPx;
    if (span < 0) return { columns: null, reason: "\u6362\u7B97\u6210\u50CF\u7D20\u540E\u533A\u95F4\u4E3A\u7A7A\uFF08a/b \u56DB\u820D\u4E94\u5165\u5230\u540C\u4E00\u5217\uFF1F\u8BF7\u628A a..b \u62C9\u5F00\uFF09" };
    const estimate = Math.floor(span / stepPx) + 1;
    if (estimate > MAX_SCAN_COLUMNS) {
      const minStepPx = Math.ceil(span / (MAX_SCAN_COLUMNS - 1));
      const minStep = Math.ceil(minStepPx / width * 1e3) / 1e3;
      return {
        columns: null,
        reason: "\u6309 step=" + step + " \u4F1A\u626B " + estimate + " \u5217\uFF0C\u8D85\u8FC7\u4E0A\u9650 " + MAX_SCAN_COLUMNS + "\uFF08\u5E27\u5BBD " + width + "\uFF0C\u6BCF\u6B65 " + stepPx + "px\uFF09\uFF1B\u628A step \u8C03\u5230 >= " + minStep + " \u518D\u6765"
      };
    }
    const out = [];
    for (let x = startPx; x <= endPx; x += stepPx) out.push(x);
    return { columns: out };
  }
  return { columns: null, reason: 'columns \u53EA\u652F\u6301\u300C\u50CF\u7D20\u6570\u7EC4\u300D\u6216\u300C"a..b step s" \u6BD4\u4F8B\u5B57\u7B26\u4E32\u300D\uFF08\u6536\u5230 ' + String(raw) + "\uFF09\u3002" + COLUMNS_SYNTAX_HINT };
}
var notFound = (reason) => ({
  found: false,
  px: null,
  py: null,
  confidence: 0,
  reason: reason || "\u672A\u547D\u4E2D"
});
function confidenceOf(runLength, minRun, firstValue, threshold) {
  const lengthScore = clamp01(runLength / Math.max(1, 3 * minRun));
  const marginScore = clamp01(Math.abs(firstValue - threshold) / MARGIN_SCALE);
  return round3(clamp01(0.6 * lengthScore + 0.4 * marginScore));
}
function columnRunOf(grid, x, fromY, toY, probe) {
  const matches = (y2) => compareOp(channelValue(grid.rgbaAt(x, y2), probe.channel), probe.op, probe.value);
  let y = fromY;
  while (y <= toY) {
    if (!matches(y)) {
      y++;
      continue;
    }
    const start = y;
    while (y <= toY && matches(y)) y++;
    const run = y - start;
    if (run >= probe.minRun) {
      return { start, run, firstValue: channelValue(grid.rgbaAt(x, start), probe.channel) };
    }
  }
  return null;
}
function scanColumns(grid, req) {
  const raw = req || {};
  if (raw.columns !== void 0 && raw.columns !== null && raw.x !== void 0 && raw.x !== null) {
    return notFound(
      "columns \u4E0E x \u4E92\u65A5\uFF1A\u4E8C\u9009\u4E00\u3002\u7ED9 x = \u5355\u5217\u8001\u7528\u6CD5\uFF08\u884C\u4E3A\u4E0D\u53D8\uFF09\uFF0C\u7ED9 columns = \u591A\u5217\u6295\u7968\uFF1B\u4E0D\u4F1A\u66FF\u4F60\u6311\u4E00\u4E2A\uFF08\u731C\u9519\u4E86\u5C31\u662F\u51E0\u5341 px \u7684\u7CFB\u7EDF\u6027\u504F\u79FB\uFF09"
    );
  }
  const probeOut = normalizeProbe(raw.probe);
  const probe = probeOut.probe;
  if (!probe) return notFound(probeOut.reason);
  const dims = frameDimsOf(grid);
  if (!dims) return notFound("\u5E27\u5C3A\u5BF8\u65E0\u6548\uFF08width/height \u5FC5\u987B\u4E3A\u6B63\uFF09");
  const aggregate = normalizeAggregate(raw.aggregate);
  if (!aggregate) {
    return notFound("aggregate \u4E0D\u652F\u6301\uFF1A" + String(raw.aggregate) + "\uFF08\u53EF\u7528 " + SCAN_AGGREGATES.join(" / ") + "\uFF09");
  }
  const columnsOut = parseColumnsSpec(raw.columns, dims.width);
  const columns = columnsOut.columns;
  if (!columns) return notFound(columnsOut.reason);
  const yOut = resolveYRange(grid, raw);
  const yRange = yOut.range;
  if (!yRange) return notFound(yOut.reason);
  const { fromY, toY, clipped } = yRange;
  const rawProbe = raw.probe && typeof raw.probe === "object" ? raw.probe : null;
  const warnings = [];
  if (!rawProbe || Number.isNaN(toNum(rawProbe.minRun))) {
    warnings.push(
      "minRun \u6CA1\u7ED9\uFF0C\u6309\u5E27\u9AD8 20% \u63A8\u8350 " + recommendMinRun(dims.height) + '\uFF08\u5F53\u524D\u6309 1 \u7B97\uFF1A\u4EFB\u4F55\u7EC6\u957F\u9644\u5C5E\u7269\u90FD\u4F1A\u62A2\u7B54\uFF0C\u591A\u5217\u6295\u7968\u4E5F\u6551\u4E0D\u56DE"\u5217\u5217\u90FD\u9519"\uFF09'
    );
  }
  const perColumn = [];
  const pys = [];
  const repOf = /* @__PURE__ */ new Map();
  for (const x of columns) {
    const hit = columnRunOf(grid, x, fromY, toY, probe);
    if (!hit) {
      perColumn.push({
        x,
        found: false,
        py: null,
        run: null,
        reason: "\u8FD9\u4E00\u5217\u6CA1\u6709\u8FDE\u7EED >= " + probe.minRun + " \u884C\u7684\u300C" + condText(probe) + "\u300D"
      });
      continue;
    }
    perColumn.push({
      x,
      found: true,
      py: hit.start,
      run: hit.run,
      confidence: confidenceOf(hit.run, probe.minRun, hit.firstValue, probe.value)
    });
    pys.push(hit.start);
    if (!repOf.has(hit.start)) repOf.set(hit.start, x);
  }
  const total = columns.length;
  const hits = pys.length;
  const confidence = total === 0 ? 0 : round3(hits / total);
  const base = {
    found: false,
    px: null,
    py: null,
    confidence,
    aggregate,
    columns,
    perColumn,
    space: "frame",
    channel: probe.channel,
    op: probe.op,
    threshold: probe.value,
    fromY,
    toY
  };
  if (warnings.length) base.warnings = warnings;
  if (clipped) base.clipped = true;
  if (hits === 0) {
    base.reason = "\u591A\u5217\u5168\u90E8\u626B\u4E0D\u5230\uFF080/" + total + " \u5217\u547D\u4E2D\uFF09\uFF1A\u6761\u4EF6\u6216 y \u533A\u95F4\u5927\u6982\u7387\u4E0D\u5BF9\uFF0C\u5148\u770B perColumn \u7684 reason";
    return base;
  }
  if (hits / total < 0.5) {
    base.reason = "\u591A\u6570\u5217\u626B\u4E0D\u5230\uFF08" + hits + "/" + total + " \u5217\u547D\u4E2D\uFF0C\u547D\u4E2D\u7387 " + Math.round(hits / total * 100) + "% < 50%\uFF09\uFF1A\u5148\u786E\u8BA4 probe \u6761\u4EF6\u5BF9\u8FD9\u6279\u5217\u662F\u5426\u6210\u7ACB\uFF0C\u518D\u8C08\u805A\u5408";
    return base;
  }
  const py = aggregateValues(pys, aggregate);
  const repX = repOf.get(py) ?? columns[0];
  return { ...base, found: true, px: repX, py, value: py, column: repX };
}
function findBodyTop(grid, req) {
  const raw = req || {};
  const topMinRun = toNum(raw.minRun);
  let probeOut = raw.probe;
  if (!Number.isNaN(topMinRun)) {
    const baseProbe = raw.probe && typeof raw.probe === "object" ? { ...raw.probe } : {};
    probeOut = { ...baseProbe, minRun: Math.max(1, Math.round(topMinRun)) };
  }
  const result = scanColumns(grid, {
    ...raw,
    probe: probeOut,
    aggregate: raw.aggregate === void 0 ? "min" : raw.aggregate
  });
  return result;
}
function resolveBand(frameWidth, band) {
  const width = toNum(frameWidth);
  if (Number.isNaN(width) || width <= 0) return { reason: "\u5E27\u5BBD\u65E0\u6548\uFF08width \u5FC5\u987B\u4E3A\u6B63\uFF09" };
  const spec = band && typeof band === "object" ? band : {};
  const centerFrac = Number.isNaN(toNum(spec.centerFrac)) ? 0.5 : toNum(spec.centerFrac);
  const widthFrac = Number.isNaN(toNum(spec.widthFrac)) ? 0.4 : toNum(spec.widthFrac);
  if (!(centerFrac >= 0 && centerFrac <= 1)) return { reason: "band.centerFrac=" + centerFrac + " \u5FC5\u987B\u843D\u5728 0~1\uFF08\u5E27\u5BBD\u6BD4\u4F8B\uFF09" };
  if (!(widthFrac > 0 && widthFrac <= 1)) return { reason: "band.widthFrac=" + widthFrac + " \u5FC5\u987B\u843D\u5728 (0,1]\uFF08\u5E27\u5BBD\u6BD4\u4F8B\uFF09" };
  const half = widthFrac / 2;
  const leftFrac = centerFrac - half;
  const x0 = Math.max(0, Math.round(leftFrac * width));
  const x1 = Math.min(width - 1, Math.round((centerFrac + half) * width) - 1);
  if (x1 < x0) return { reason: "band \u6362\u7B97\u540E\u662F\u7A7A\u533A\u95F4\uFF08x0=" + x0 + " > x1=" + x1 + "\uFF09\uFF1AwidthFrac \u592A\u5C0F\u6216 centerFrac \u8D34\u8FB9" };
  return { x0, x1, centerFrac, widthFrac };
}
function rowRunOf(grid, y, x0, x1, probe) {
  let best = 0;
  let bestStart = x0;
  let x = x0;
  while (x <= x1) {
    const value = channelValue(grid.rgbaAt(x, y), probe.channel);
    if (!compareOp(value, probe.op, probe.value)) {
      x++;
      continue;
    }
    const start = x;
    while (x <= x1 && compareOp(channelValue(grid.rgbaAt(x, y), probe.channel), probe.op, probe.value)) x++;
    const run = x - start;
    if (run > best) {
      best = run;
      bestStart = start;
    }
  }
  if (best === 0) return { run: 0, startX: x0, endX: x0, midValue: Number.NaN };
  const endX = bestStart + best - 1;
  const midX = bestStart + Math.floor((best - 1) / 2);
  return { run: best, startX: bestStart, endX, midValue: channelValue(grid.rgbaAt(midX, y), probe.channel) };
}
function findBodyBottom(grid, req) {
  const raw = req || {};
  const probeOut = normalizeProbe(raw.probe);
  const probe = probeOut.probe;
  if (!probe) return notFound(probeOut.reason);
  const dims = frameDimsOf(grid);
  if (!dims) return notFound("\u5E27\u5C3A\u5BF8\u65E0\u6548\uFF08width/height \u5FC5\u987B\u4E3A\u6B63\uFF09");
  const bandOut = resolveBand(dims.width, raw.band);
  if ("reason" in bandOut) return notFound(bandOut.reason);
  const { x0, x1 } = bandOut;
  const yOut = resolveYRange(grid, raw);
  const yRange = yOut.range;
  if (!yRange) return notFound(yOut.reason);
  const { fromY, toY, clipped } = yRange;
  const minRunPx = Number.isNaN(toNum(raw.minRunPx)) ? 1 : Math.max(1, Math.round(toNum(raw.minRunPx)));
  const warnings = [];
  if (Number.isNaN(toNum(raw.minRunPx))) {
    warnings.push("minRunPx \u6CA1\u7ED9\uFF0C\u6309 1 \u7B97\uFF1A\u6574\u6761\u5224\u636E\u5F62\u540C\u6CA1\u6709\uFF0C\u6563\u843D\u7684\u9634\u5F71\u4E5F\u80FD\u6EE1\u8DB3\uFF0C\u5B9E\u9645\u7528\u5FC5\u987B\u7ED9");
  }
  for (let y = toY; y >= fromY; y--) {
    const row = rowRunOf(grid, y, x0, x1, probe);
    if (row.run < minRunPx) continue;
    const lengthScore = clamp01(row.run / Math.max(1, 2 * minRunPx));
    const marginScore = clamp01(Math.abs(row.midValue - probe.value) / MARGIN_SCALE);
    const result = {
      found: true,
      px: row.startX + Math.floor((row.run - 1) / 2),
      py: y,
      value: y,
      confidence: round3(clamp01(0.6 * lengthScore + 0.4 * marginScore)),
      run: row.run,
      runLength: row.run,
      bandX: [x0, x1],
      minRunPx,
      channel: probe.channel,
      op: probe.op,
      threshold: probe.value,
      fromY,
      toY,
      space: "frame"
    };
    if (warnings.length) result.warnings = warnings;
    if (clipped) result.clipped = true;
    return result;
  }
  const miss = notFound(
    "\u5728 y=[" + fromY + "," + toY + "] \u7684\u4E2D\u592E\u5E26 x=[" + x0 + "," + x1 + "] \u91CC\uFF0C\u6CA1\u6709\u4E00\u884C\u5B58\u5728\u8FDE\u7EED >= " + minRunPx + " \u4E2A\u300C" + condText(probe) + "\u300D\u7684\u50CF\u7D20"
  );
  miss.bandX = [x0, x1];
  miss.minRunPx = minRunPx;
  miss.space = "frame";
  if (warnings.length) miss.warnings = warnings;
  if (clipped) miss.clipped = true;
  return miss;
}

// src/sprite/semantic.ts
var GUESS_TOP_PROBE = { channel: "whiteness", op: ">", value: 0 };
var GUESS_BOTTOM_PROBE = { channel: "luma", op: "<", value: 110 };
function guessTopMinRun(cellHeight) {
  const h = Math.max(0, Math.round(Number(cellHeight) || 0));
  return Math.max(2, Math.round(h * 0.05));
}
function guessBottomMinRunPx(cellWidth) {
  const w = Math.max(0, Math.round(Number(cellWidth) || 0));
  return Math.max(3, Math.round(w * 0.06));
}
function gridOf(image) {
  return {
    width: image.width,
    height: image.height,
    rgbaAt: (x, y) => {
      const i = (y * image.width + x) * 4;
      return [image.rgba[i], image.rgba[i + 1], image.rgba[i + 2], image.rgba[i + 3]];
    }
  };
}
function maskBBox(mask) {
  let x0 = mask.width;
  let y0 = mask.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < mask.height; y++) {
    const row = y * mask.width;
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[row + x] !== 1) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 || y1 < 0 ? null : { x0, y0, x1, y1 };
}
function pickColumns(x0, x1) {
  const width = x1 - x0 + 1;
  if (width <= 1) return [x0];
  const out = [];
  for (let i = 0; i < 5; i++) {
    const x = Math.round(x0 + (width - 1) * (0.3 + 0.4 * (i / 4)));
    if (!out.includes(x)) out.push(x);
  }
  return out.length > 0 ? out : [x0];
}
function guessSemanticHeight(image, options = {}) {
  const fail2 = (reason, top2, bottom2) => ({
    ok: false,
    topY: null,
    bottomY: null,
    height: null,
    ...top2 ? { top: top2 } : {},
    ...bottom2 ? { bottom: bottom2 } : {},
    reason
  });
  const width = Math.round(Number(image?.width ?? 0));
  const height = Math.round(Number(image?.height ?? 0));
  if (!(width > 0 && height > 0)) return fail2(`\u8FD9\u4E00\u683C\u662F\u7A7A\u56FE\uFF08${String(width)}x${String(height)}\uFF09\uFF0C\u6CA1\u6CD5\u731C\u8EAB\u9AD8`);
  const box = maskBBox(bodyCoreMask(image));
  if (!box) return fail2("\u8FD9\u4E00\u683C\u91CC\u6CA1\u6709\u4E3B\u4F53\uFF08body-core \u63A9\u819C\u662F\u7A7A\u7684\uFF09\uFF0C\u6CA1\u6CD5\u731C\u8EAB\u9AD8");
  const grid = gridOf(image);
  const top = findBodyTop(grid, {
    columns: pickColumns(box.x0, box.x1),
    fromY: box.y0,
    toY: box.y1,
    probe: { ...options.topProbe ?? GUESS_TOP_PROBE, minRun: options.topMinRun ?? guessTopMinRun(height) },
    aggregate: "min"
  });
  if (top.found !== true || typeof top.py !== "number") {
    return fail2("\u4E0A\u7AEF\u6CA1\u731C\u51FA\u6765\uFF08whiteness \u5224\u636E\u5728\u8FD9\u683C\u7684\u4E3B\u4F53\u5217\u4E0A\u4E00\u6761\u8FDE\u7EED\u6BB5\u90FD\u6CA1\u547D\u4E2D\uFF09", top);
  }
  const bandCenter = width > 0 ? (box.x0 + box.x1) / 2 / width : 0.5;
  const bottom = findBodyBottom(grid, {
    fromY: top.py,
    toY: box.y1,
    probe: { ...options.bottomProbe ?? GUESS_BOTTOM_PROBE },
    band: { centerFrac: bandCenter, widthFrac: 0.4 },
    minRunPx: options.bottomMinRunPx ?? guessBottomMinRunPx(width)
  });
  if (bottom.found !== true || typeof bottom.py !== "number") {
    return fail2("\u4E0B\u7AEF\u6CA1\u731C\u51FA\u6765\uFF08luma<110 \u5728\u4E2D\u592E\u7AD6\u5E26\u91CC\u6CA1\u626B\u5230\u591F\u957F\u7684\u8FDE\u7EED\u6BB5\uFF09", top, bottom);
  }
  if (bottom.py <= top.py) {
    return fail2(`\u4E0B\u7AEF\uFF08\u7B2C ${bottom.py} \u884C\uFF09\u4E0D\u5728\u4E0A\u7AEF\uFF08\u7B2C ${top.py} \u884C\uFF09\u4E0B\u9762\uFF0C\u8FD9\u6B21\u731C\u6D4B\u4E0D\u53EF\u7528`, top, bottom);
  }
  return { ok: true, topY: top.py, bottomY: bottom.py, height: bottom.py - top.py + 1, top, bottom };
}
var BBOX_BASIS_WARNING = "measured \u7684\u53E3\u5F84\u662F bbox\uFF08alpha \u5305\u56F4\u76D2\uFF09\uFF1A\u5446\u6BDB/\u5C3E\u5DF4/\u6302\u4EF6\u90FD\u4F1A\u88AB\u7B97\u8FDB\u8EAB\u9AD8\uFF0C\u540C\u4E00\u7EC4\u7D20\u6750\u4E0E\u8BED\u4E49\u8EAB\u9AD8\u80FD\u5DEE 4~6%\u2014\u2014\u8981\u6309\u8BED\u4E49\u5BF9\u9F50\u8BF7\u663E\u5F0F\u7ED9 span\uFF08\u8EAB\u9AD8\u4E0A\u7AEF\u2192\u8EAB\u9AD8\u4E0B\u7AEF\uFF0C\u5E27\u50CF\u7D20\uFF09";
var GUESSED_BASIS_WARNING = "\u8BED\u4E49\u8EAB\u9AD8\u662F\u731C\u7684\uFF08whiteness \u4E0A\u7AEF / luma<110 \u4E0B\u7AEF\uFF0C\u9ED8\u8BA4\u5224\u636E\uFF09\uFF0C\u7D20\u6750\u4E0D\u5339\u914D\u8BF7\u663E\u5F0F\u7ED9 span";
function resolveMeasuredBasis(input) {
  const bboxHeight = Number.isFinite(input.bboxHeight) ? Math.max(0, Math.round(input.bboxHeight)) : 0;
  const guessed = typeof input.guessedHeight === "number" && Number.isFinite(input.guessedHeight) && input.guessedHeight > 0 ? Math.round(input.guessedHeight) : null;
  const span = input.span;
  const spanSemantic = input.spanBasis !== "bbox";
  const ratio = typeof input.ratio === "number" && Number.isFinite(input.ratio) && input.ratio > 0 ? input.ratio : null;
  if (span && spanSemantic) {
    const spanLen = Math.abs(Math.round(span.toY) - Math.round(span.fromY)) + 1;
    if (ratio !== null && spanLen > 0) {
      const semanticHeight = Math.round(spanLen * ratio);
      return { bboxHeight, semanticHeight, basis: "semantic", charHeightPx: semanticHeight, warnings: [] };
    }
    return {
      bboxHeight,
      semanticHeight: guessed,
      basis: "bbox",
      charHeightPx: bboxHeight,
      warnings: [`\u62FF\u5230\u4E86 span \u4F46\u7B97\u4E0D\u51FA\u7F29\u653E\u6BD4\uFF08scaleTo \u6CA1\u56DE sourcePx/achievedPx\uFF09\uFF0C\u8FD9\u6B21\u6309 bbox \u53E3\u5F84\uFF1A${BBOX_BASIS_WARNING}`]
    };
  }
  if (span && !spanSemantic) {
    return {
      bboxHeight,
      semanticHeight: guessed,
      basis: "bbox",
      charHeightPx: bboxHeight,
      warnings: [BBOX_BASIS_WARNING]
    };
  }
  if (guessed !== null) {
    return {
      bboxHeight,
      semanticHeight: guessed,
      basis: "guessed",
      charHeightPx: guessed,
      warnings: [GUESSED_BASIS_WARNING]
    };
  }
  return {
    bboxHeight,
    semanticHeight: null,
    basis: "bbox",
    charHeightPx: bboxHeight,
    warnings: [BBOX_BASIS_WARNING, ...input.guessReason ? [`\u8BED\u4E49\u8EAB\u9AD8\u6CA1\u731C\u51FA\u6765\uFF1A${input.guessReason}`] : []]
  };
}

// src/sprite/select.ts
var SELECT_SEMANTIC_LIMIT = 12;
function cropCell(image, rect) {
  const x0 = Math.max(0, Math.round(rect.x));
  const y0 = Math.max(0, Math.round(rect.y));
  const x1 = Math.min(image.width, x0 + Math.max(0, Math.round(rect.w)));
  const y1 = Math.min(image.height, y0 + Math.max(0, Math.round(rect.h)));
  const width = Math.max(1, x1 - x0);
  const height = Math.max(1, y1 - y0);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const srcRow = (y0 + y) * image.width;
    for (let x = 0; x < width; x++) {
      const from = (srcRow + x0 + x) * 4;
      const to = (y * width + x) * 4;
      rgba[to] = image.rgba[from];
      rgba[to + 1] = image.rgba[from + 1];
      rgba[to + 2] = image.rgba[from + 2];
      rgba[to + 3] = image.rgba[from + 3];
    }
  }
  return { width, height, rgba };
}
function selectBaselineCell(image, grid, mode, alphaThreshold = CONTENT_ALPHA_CUT) {
  const cols = Math.max(1, Math.floor(grid.cols));
  const rows = Math.max(1, Math.floor(grid.rows));
  const cellWidth = Math.max(1, Math.round(grid.cellWidth));
  const cellHeight = Math.max(1, Math.round(grid.cellHeight));
  const totalCells = cols * rows;
  if (typeof mode === "number") {
    const cellIndex = Math.max(0, Math.floor(mode));
    if (cellIndex >= totalCells) {
      throw new Error(`cellIndex=${cellIndex} \u8D85\u51FA\u7F51\u683C\uFF08${cols}\xD7${rows}\uFF0C\u6700\u5927\u5E8F\u53F7 ${totalCells - 1}\uFF09`);
    }
    return { cellIndex, basis: "fixed", heightPx: 0, cellsScanned: 0, semanticCells: 0 };
  }
  const cells = Array.from({ length: totalCells }, (_one, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const rect = { x: col * cellWidth, y: row * cellHeight, w: cellWidth, h: cellHeight };
    const content = cellContentOf(image, rect, index, col, row, alphaThreshold);
    return { index, rect, heightPx: content.charHeightPx, empty: content.empty };
  });
  const filled = cells.filter((cell) => !cell.empty);
  if (filled.length === 0) {
    return {
      cellIndex: 0,
      basis: "bbox",
      heightPx: 0,
      cellsScanned: totalCells,
      semanticCells: 0,
      note: `\u5168\u91CF\u91CF\u4E86 ${totalCells} \u683C\uFF0C\u4E00\u683C\u5185\u5BB9\u90FD\u6CA1\u6709\uFF08\u62FC\u9519/\u5168\u900F\uFF1F\uFF09\uFF0C\u9000\u56DE\u7B2C 0 \u683C`
    };
  }
  const heights = filled.map((cell) => cell.heightPx);
  const medianHeight = medianOf(heights);
  if (mode === "median") {
    let chosen = filled[0];
    for (const cell of filled) {
      const gap = Math.abs(cell.heightPx - medianHeight);
      const best2 = Math.abs(chosen.heightPx - medianHeight);
      if (gap < best2 || gap === best2 && cell.heightPx > chosen.heightPx || gap === best2 && cell.heightPx === chosen.heightPx && cell.index < chosen.index) {
        chosen = cell;
      }
    }
    return {
      cellIndex: chosen.index,
      basis: "bbox",
      heightPx: chosen.heightPx,
      cellsScanned: totalCells,
      semanticCells: 0,
      note: `cellIndex=median\uFF1A\u91CF\u4E86 ${filled.length}/${totalCells} \u683C\uFF0Cbbox \u9AD8\u4E2D\u4F4D\u6570 ${medianHeight}px \u2192 \u7B2C ${chosen.index} \u683C\uFF08${chosen.heightPx}px\uFF09`
    };
  }
  const shortlist = [...filled].sort((a, b) => b.heightPx - a.heightPx || a.index - b.index).slice(0, SELECT_SEMANTIC_LIMIT);
  const ranked = shortlist.map((cell) => {
    const guess = guessSemanticHeight(cropCell(image, cell.rect));
    const semantic = guess.ok && typeof guess.height === "number" && guess.height > 0 ? guess.height : null;
    return {
      index: cell.index,
      bboxHeightPx: cell.heightPx,
      semanticHeightPx: semantic,
      usePx: semantic ?? cell.heightPx
    };
  });
  let best = ranked[0];
  for (const entry of ranked) {
    const better = entry.usePx > best.usePx || entry.usePx === best.usePx && entry.bboxHeightPx > best.bboxHeightPx || entry.usePx === best.usePx && entry.bboxHeightPx === best.bboxHeightPx && entry.index < best.index;
    if (better) best = entry;
  }
  const semanticCells = ranked.filter((entry) => entry.semanticHeightPx !== null).length;
  const basis = best.semanticHeightPx === null ? "bbox" : "semantic";
  const note = `cellIndex=tallest\uFF1A\u91CF\u4E86 ${filled.length}/${totalCells} \u683C\uFF0C\u5728 bbox \u6700\u9AD8\u7684 ${ranked.length} \u683C\u91CC\u731C\u8BED\u4E49\u8EAB\u9AD8\uFF08\u731C\u51FA ${semanticCells} \u683C\uFF09\u2192 \u7B2C ${best.index} \u683C\uFF08${basis === "semantic" ? `\u8BED\u4E49\u9AD8 ${best.semanticHeightPx}px` : `bbox \u9AD8 ${best.bboxHeightPx}px\uFF08\u8BED\u4E49\u8EAB\u9AD8\u6CA1\u731C\u51FA\u6765\uFF09`}\uFF09`;
  return { cellIndex: best.index, basis, heightPx: best.usePx, cellsScanned: totalCells, semanticCells, note };
}

// src/sprite/tuning.ts
function resolveAutotuneGoal(goal) {
  return {
    maxBgResidual: Number.isFinite(goal?.maxBgResidual) ? Number(goal?.maxBgResidual) : 5e-3,
    minSubjectCoverage: Number.isFinite(goal?.minSubjectCoverage) ? Number(goal?.minSubjectCoverage) : 0.6,
    maxEdgeGreen: Number.isFinite(goal?.maxEdgeGreen) ? Number(goal?.maxEdgeGreen) : 0.02
  };
}
function autotunePenalty(step, goal) {
  const bg = step.bgResidual / Math.max(goal.maxBgResidual, 1e-6);
  const edge = step.edgeGreen / Math.max(goal.maxEdgeGreen, 1e-6);
  const coverage = (goal.minSubjectCoverage - step.subjectCoverage) / Math.max(goal.minSubjectCoverage, 1e-6);
  return bg + edge + coverage;
}
function stepReachedGoal(step, goal) {
  return step.bgResidual <= goal.maxBgResidual && step.subjectCoverage >= goal.minSubjectCoverage && step.edgeGreen <= goal.maxEdgeGreen;
}
function autotuneMissedReasons(step, goal) {
  const out = [];
  if (!(step.bgResidual <= goal.maxBgResidual)) {
    out.push(`bgResidual ${fmt(step.bgResidual)} > \u76EE\u6807 ${fmt(goal.maxBgResidual)}`);
  }
  if (!(step.subjectCoverage >= goal.minSubjectCoverage)) {
    out.push(`subjectCoverage ${fmt(step.subjectCoverage)} < \u76EE\u6807 ${fmt(goal.minSubjectCoverage)}`);
  }
  if (!(step.edgeGreen <= goal.maxEdgeGreen)) {
    out.push(`edgeGreen ${fmt(step.edgeGreen)} > \u76EE\u6807 ${fmt(goal.maxEdgeGreen)}`);
  }
  return out;
}
function fmt(value) {
  if (!Number.isFinite(value)) return String(value);
  return Math.abs(value) >= 1 ? value.toFixed(3) : value.toFixed(4);
}
function pickAutotuneBest(trace, goal) {
  let best;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (const step of trace) {
    const penalty = autotunePenalty(step, goal);
    if (penalty < bestPenalty) {
      best = step;
      bestPenalty = penalty;
    }
  }
  return best;
}
function resolveAutotune(input) {
  const startStep = input.trace[0];
  if (input.reachedStep) {
    return {
      appliedParams: { ...input.reachedStep.params },
      bestParams: { ...input.reachedStep.params },
      bestStep: input.reachedStep,
      reachedGoal: true,
      warnings: [],
      ...startStep ? { startStep } : {}
    };
  }
  const best = pickAutotuneBest(input.trace, input.goal);
  const appliedParams = { ...input.startParams };
  const warnings = [];
  if (!best) {
    warnings.push(
      "autotune \u672A\u8FBE\u6807\uFF0C\u800C\u4E14\u4E00\u8F6E\u6307\u6807\u90FD\u6CA1\u62FF\u5230\uFF08preview \u6CA1\u56DE stats\uFF09\uFF1A\u5DF2\u6309\u4F60\u7ED9\u7684\u53C2\u6570\u8FD4\u56DE\uFF0C\u6CA1\u6709\u751F\u6210\u4EFB\u4F55\u641C\u7D22\u7ED3\u8BBA\u2014\u2014\u5148\u7528 sprite_key_preview \u786E\u8BA4\u9875\u9762\u80FD\u51FA stats \u518D\u91CD\u8DD1"
    );
    return { appliedParams, bestParams: appliedParams, reachedGoal: false, warnings };
  }
  const missed = startStep ? autotuneMissedReasons(startStep, input.goal) : [];
  const missedText = missed.length > 0 ? missed.join("\uFF1B") : "\u76EE\u6807\u6CA1\u8FBE\u6210";
  if (!startStep || best.round === startStep.round) {
    warnings.push(
      `autotune \u672A\u8FBE\u6807\uFF08${missedText}\uFF09\uFF1A**\u5DF2\u4FDD\u7559\u4F60\u7ED9\u7684\u53C2\u6570**\uFF0C\u800C\u4E14\u641C\u7D22\u6CA1\u627E\u5230\u66F4\u597D\u7684\u7EC4\u5408\uFF08bestParams \u4E0E\u4F60\u7ED9\u7684\u5B8C\u5168\u76F8\u540C\uFF09\u2014\u2014\u76F4\u63A5\u7528 appliedParams\uFF0C\u522B\u53BB trace \u91CC\u6311\u66F4\u5DEE\u7684\u8F6E\u6B21`
    );
    return {
      appliedParams,
      bestParams: { ...best.params },
      bestStep: best,
      reachedGoal: false,
      warnings,
      ...startStep ? { startStep } : {}
    };
  }
  warnings.push(
    `autotune \u672A\u8FBE\u6807\uFF08${missedText}\uFF09\uFF1A**\u5DF2\u4FDD\u7559\u4F60\u7ED9\u7684\u53C2\u6570**\uFF08\u6CA1\u88AB\u641C\u7D22\u4E2D\u7684\u52A3\u89E3\u8986\u76D6\uFF09\uFF1B\u641C\u7D22\u5230\u7684\u6700\u4F18\u89E3\u662F\u7B2C ${best.round} \u8F6E ${describeStep(best, input.goal)}\u3002\u4E0E\u4F60\u7684\u53C2\u6570\u76F8\u6BD4\uFF1A${compareSteps(startStep, best)}\u2014\u2014\u8981\u4E0D\u8981\u7528\u5B83\u81EA\u5DF1\u51B3\u5B9A\uFF08appliedParams \u662F\u4F60\u73B0\u5728\u8FD9\u5957\uFF0CbestParams \u662F\u641C\u7D22\u8BA4\u4E3A\u66F4\u597D\u7684\u90A3\u5957\uFF09`
  );
  return {
    appliedParams,
    bestParams: { ...best.params },
    bestStep: best,
    reachedGoal: false,
    warnings,
    ...startStep ? { startStep } : {}
  };
}
function describeStep(step, goal) {
  return `\uFF08bgResidual ${fmt(step.bgResidual)}/${fmt(goal.maxBgResidual)}\u3001subjectCoverage ${fmt(step.subjectCoverage)}/${fmt(goal.minSubjectCoverage)}\u3001edgeGreen ${fmt(step.edgeGreen)}/${fmt(goal.maxEdgeGreen)}\uFF09`;
}
function compareSteps(from, to) {
  const verdict = (a, b) => b < a - 1e-9 ? "\u66F4\u597D" : b > a + 1e-9 ? "\u66F4\u5DEE" : "\u6301\u5E73";
  return `bgResidual ${fmt(from.bgResidual)} \u2192 ${fmt(to.bgResidual)}\uFF08${verdict(from.bgResidual, to.bgResidual)}\uFF09\u3001edgeGreen ${fmt(from.edgeGreen)} \u2192 ${fmt(to.edgeGreen)}\uFF08${verdict(from.edgeGreen, to.edgeGreen)}\uFF09`;
}

// src/sprite/verify.ts
var DEFAULT_HEIGHT_PCT = 0.01;
var DEFAULT_ANCHOR_PX = 2;
function median(values) {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function verifyConsistency(metas, options = {}) {
  const heightPct = options.heightPct ?? DEFAULT_HEIGHT_PCT;
  const anchorPx = options.anchorPx ?? DEFAULT_ANCHOR_PX;
  const tolerance = { heightPct, anchorPx };
  if (!Array.isArray(metas) || metas.length === 0) {
    return { ok: false, count: 0, tolerance, items: [], warnings: [], reason: "\u6CA1\u6709\u53EF\u6821\u9A8C\u7684 meta\uFF08\u4F20\u8FDB\u6765\u7684\u5217\u8868\u662F\u7A7A\u7684\uFF09" };
  }
  const items = metas.map((meta, index) => {
    const name = (meta.name ?? `#${index + 1}`).toString();
    const problems = [];
    if (typeof meta.charHeightPx !== "number" || !(meta.charHeightPx > 0)) problems.push("\u7F3A charHeightPx");
    if (typeof meta.anchorX !== "number") problems.push("\u7F3A anchorX");
    if (typeof meta.anchorY !== "number") problems.push("\u7F3A anchorY");
    if (meta.anchorWritten === false) problems.push("anchorWritten=false\uFF08\u951A\u70B9\u6CA1\u843D\u76D8\uFF0C\u53EF\u80FD\u662F\u65E7\u7248\u5BFC\u51FA\uFF09");
    if (typeof meta.cellWidth !== "number" || meta.cellWidth <= 0) problems.push("\u7F3A cellWidth\uFF08\u951A\u70B9\u65E0\u6CD5\u6298\u7B97\u6210\u50CF\u7D20\uFF09");
    if (typeof meta.fps !== "number" || meta.fps <= 0) problems.push("\u7F3A fps");
    const item = { name, problems };
    if (typeof meta.charHeightPx === "number") item.charHeightPx = meta.charHeightPx;
    if (typeof meta.anchorX === "number" && typeof meta.cellWidth === "number") {
      item.anchorXPx = Number((meta.anchorX * meta.cellWidth).toFixed(3));
    }
    return item;
  });
  const heights = items.map((item) => item.charHeightPx).filter((v) => typeof v === "number");
  const referenceCharHeight = options.referenceCharHeight ?? median(heights);
  const anchorXs = items.map((item) => item.anchorXPx).filter((v) => typeof v === "number");
  const referenceAnchorX = anchorXs.length > 0 ? median(anchorXs) : void 0;
  const warnings = [];
  if (!Number.isFinite(referenceCharHeight)) {
    warnings.push("\u6CA1\u6709\u4E00\u6761\u5E26 charHeightPx\uFF0C\u65E0\u6CD5\u6BD4\u8F83\u8EAB\u9AD8");
  }
  for (const item of items) {
    if (item.charHeightPx !== void 0 && Number.isFinite(referenceCharHeight)) {
      const deltaPct = (item.charHeightPx - referenceCharHeight) / referenceCharHeight;
      item.deltaPct = Number(deltaPct.toFixed(5));
      if (Math.abs(deltaPct) > heightPct + 1e-9) {
        const sign = deltaPct > 0 ? "\u504F\u5927" : "\u504F\u5C0F";
        warnings.push(
          `${item.name}\uFF1A\u8EAB\u9AD8 ${item.charHeightPx}px\uFF0C\u6BD4\u57FA\u51C6 ${referenceCharHeight}px ${sign} ${(Math.abs(deltaPct) * 100).toFixed(2)}%\uFF08\u5BB9\u5DEE ${(heightPct * 100).toFixed(1)}%\uFF09`
        );
      }
    }
    if (item.anchorXPx !== void 0 && referenceAnchorX !== void 0) {
      const delta = Number((item.anchorXPx - referenceAnchorX).toFixed(3));
      item.deltaAnchorXPx = delta;
      if (Math.abs(delta) > anchorPx + 1e-9) {
        warnings.push(`${item.name}\uFF1A\u951A\u70B9 X \u6298 ${item.anchorXPx}px\uFF0C\u504F\u79BB\u4E2D\u4F4D\u6570 ${delta > 0 ? "+" : ""}${delta}px\uFF08\u5BB9\u5DEE ${anchorPx}px\uFF09`);
      }
    }
    if (item.problems.length > 0) warnings.push(`${item.name}\uFF1A${item.problems.join("\uFF1B")}`);
  }
  const conventions = new Set(metas.map((meta) => meta.anchorConvention).filter((v) => typeof v === "string"));
  if (conventions.size > 1) {
    warnings.push(`\u951A\u70B9\u53E3\u5F84\u4E0D\u4E00\u81F4\uFF1A${[...conventions].join(" / ")}\uFF08\u6DF7\u7528\u4F1A\u8BA9\u5207\u52A8\u753B\u65F6\u89D2\u8272\u8DF3\u4F4D\uFF09`);
  }
  if (metas.some((meta) => meta.anchorConvention === void 0)) {
    warnings.push("\u6709 meta \u7F3A anchorConvention\uFF08\u65E0\u6CD5\u5224\u65AD\u53E3\u5F84\uFF09");
  }
  return {
    ok: warnings.length === 0,
    count: items.length,
    reference: Number.isFinite(referenceCharHeight) ? { charHeightPx: referenceCharHeight, ...referenceAnchorX !== void 0 ? { anchorXPx: referenceAnchorX } : {} } : void 0,
    tolerance,
    items,
    warnings
  };
}

// src/sprite/service.ts
var WATERMARK_AUTO_CONFIDENCE = 0.8;
function dataUrlToBuffer(dataUrl) {
  const text = typeof dataUrl === "string" ? dataUrl : "";
  const comma = text.indexOf(",");
  if (!text.startsWith("data:") || comma < 0) return void 0;
  if (!text.slice(0, comma).includes("base64")) return void 0;
  try {
    return Buffer.from(text.slice(comma + 1), "base64");
  } catch {
    return void 0;
  }
}
var PAGE_ROUTE = "/";
var VIDEO_ROUTE = "/__video/";
var MAX_VIDEO_BYTES = 200 * 1024 * 1024;
function startToolServer(toolHtmlPath, videos) {
  return new Promise((resolve, reject) => {
    const html = readFileSync2(toolHtmlPath);
    const server = createServer((request, response) => {
      const url = request.url ?? "/";
      if (url.startsWith(VIDEO_ROUTE)) {
        const token = url.slice(VIDEO_ROUTE.length).split("?")[0] ?? "";
        const file = videos.get(token);
        if (!file || !existsSync2(file)) {
          response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("video not found");
          return;
        }
        const stat = statSync(file);
        response.writeHead(200, {
          "Content-Type": "application/octet-stream",
          "Content-Length": stat.size,
          "Cache-Control": "no-store"
        });
        if (request.method === "HEAD") {
          response.end();
          return;
        }
        createReadStream(file).pipe(response);
        return;
      }
      if (!url.startsWith(PAGE_ROUTE)) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("not found");
        return;
      }
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": html.byteLength,
        "Cache-Control": "no-store"
      });
      response.end(html);
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      if (!port) {
        reject(new Error("\u5DE5\u5177\u9875\u670D\u52A1\u6CA1\u62FF\u5230\u7AEF\u53E3"));
        return;
      }
      resolve({ origin: `http://127.0.0.1:${port}`, server });
    });
  });
}
async function resolveExportAnchor(call, args) {
  const written = typeof args.anchorX === "number" || typeof args.anchorY === "number";
  if (written) {
    await call("setAnchor", {
      ...typeof args.anchorX === "number" ? { x: args.anchorX } : {},
      ...typeof args.anchorY === "number" ? { y: args.anchorY } : {}
    });
  }
  const anchor = await call("getAnchor");
  if (typeof anchor?.anchorX !== "number" || typeof anchor?.anchorY !== "number") {
    throw new Error("\u9875\u9762 getAnchor \u6CA1\u6709\u8FD4\u56DE anchorX/anchorY\uFF08\u6865\u63A5\u7248\u672C\u8FC7\u65E7\uFF1F\uFF09\uFF0C\u8FD9\u6B21\u4E0D\u5199 meta \u91CC\u7684\u951A\u70B9");
  }
  return {
    anchor: {
      ...anchor,
      anchorX: anchor.anchorX,
      anchorY: anchor.anchorY,
      convention: anchor.convention === "y-from-top" ? "y-from-top" : "y-from-bottom"
    },
    written
  };
}
function buildExportMeta(input) {
  return {
    ...input.built.meta ?? {},
    // P0-2：页面那边 meta.name 取的是「输出参数」输入框（headless 永远是 sprite_sheet），
    // 跟实际文件名对不上；这里用调用方真正传的 name 覆盖掉。
    name: input.name,
    format: input.format,
    width: input.built.width ?? null,
    height: input.built.height ?? null,
    sheetWidth: input.built.width ?? null,
    sheetHeight: input.built.height ?? null,
    // P0-1：以前这里写死 null，下游只能自己拿 width/cols 去除，四舍五入差 1px 就对不齐裁剪。
    // 现在直接给整数，并保证 cellWidth*cols === width（除不尽时按整除值给，差的那点进 warnings）。
    cellWidth: input.cellWidth,
    cellHeight: input.cellHeight,
    anchorX: input.anchor.anchorX,
    anchorY: input.anchor.anchorY,
    anchorConvention: input.anchor.convention,
    // P2-6：两个方向都给，消费端（形象 manifest / 桌面挂件用 0=顶）不用再人工换算。
    anchorYTopDown: Number((1 - input.anchor.anchorY).toFixed(6)),
    // P0-1：明确告诉调用方"这次到底写没写锚点"——没传锚点参数时是 false（meta 里是页面当前值）。
    anchorWritten: input.anchorWritten,
    // P2-7：帧率跟着 prepare 的 fps 走，缺省 12（工具默认）。形象侧想按它播就直接读。
    fps: input.fps,
    scale: input.scaled.scale,
    charHeightPx: input.scaled.achievedPx,
    appliedParams: input.appliedParams,
    generatedAt: input.generatedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
    engine: "dsh-remote-dafeiyu/sprite"
  };
}
function firstNonEmptyCell(decoded, measured) {
  const cell = measured.perCell.find((one3) => one3.empty !== true);
  if (!cell) return void 0;
  try {
    return cropRgba(decoded, {
      x: cell.col * measured.cellWidth,
      y: cell.row * measured.cellHeight,
      w: measured.cellWidth,
      h: measured.cellHeight
    });
  } catch {
    return void 0;
  }
}
function measuredBasisOf(raw, decoded, pass) {
  const bboxHeight = raw.bboxHeight ?? raw.charHeightPx;
  const spanBasis = pass.spanBasis === "bbox" ? "bbox" : "semantic";
  const needGuess = !(pass.span && spanBasis === "semantic");
  let guess;
  if (needGuess) {
    const cell = firstNonEmptyCell(decoded, raw);
    if (cell) {
      try {
        guess = guessSemanticHeight({ width: cell.width, height: cell.height, rgba: cell.rgba });
      } catch {
        guess = void 0;
      }
    }
  }
  const ratio = Number.isFinite(pass.scaled.sourcePx) && pass.scaled.sourcePx > 0 && Number.isFinite(pass.scaled.achievedPx) ? pass.scaled.achievedPx / pass.scaled.sourcePx : void 0;
  return resolveMeasuredBasis({
    bboxHeight,
    ...pass.span ? { span: pass.span } : {},
    spanBasis,
    ...ratio !== void 0 ? { ratio } : {},
    guessedHeight: guess?.ok === true ? guess.height : null,
    ...guess && guess.ok !== true && guess.reason ? { guessReason: guess.reason } : {}
  });
}
async function runExportPass(args) {
  const warnings = [];
  const scaled = await args.call("scaleTo", {
    ...typeof args.charHeightPx === "number" ? { charHeightPx: args.charHeightPx } : {},
    ...typeof args.targetHeight === "number" ? { targetCellHeight: args.targetHeight } : {},
    ...args.span ? { span: args.span } : {}
  });
  const anchorOut = await resolveExportAnchor(args.call, args);
  if (!anchorOut.written) warnings.push(anchorNotWrittenWarning(anchorOut.anchor));
  const built = await args.call("buildSheetDataURL", {
    cols: args.cols,
    rows: args.rows,
    format: args.format,
    ...typeof args.quality === "number" ? { quality: args.quality } : {}
  });
  const buffer = dataUrlToBuffer(built.dataURL);
  if (!buffer) throw new Error("\u9875\u9762\u6CA1\u8FD4\u56DE\u7CBE\u7075\u56FE\uFF08dataURL \u4E3A\u7A7A\uFF09");
  if (args.format === "png") assertNotOpaque(analyzeSpritePng(buffer));
  const sheetWidthOut = built.width ?? 0;
  const sheetHeightOut = built.height ?? 0;
  const cellWidth = sheetWidthOut > 0 ? Math.round(sheetWidthOut / args.cols) : null;
  const cellHeight = sheetHeightOut > 0 ? Math.round(sheetHeightOut / args.rows) : null;
  if (cellWidth !== null && cellWidth * args.cols !== sheetWidthOut) {
    warnings.push(
      `cellWidth*cols=${cellWidth * args.cols} \u4E0E\u56FE\u96C6\u5BBD ${sheetWidthOut} \u5DEE ${sheetWidthOut - cellWidth * args.cols}px\uFF08\u7F29\u653E\u53D6\u6574\uFF09`
    );
  }
  if (cellHeight !== null && cellHeight * args.rows !== sheetHeightOut) {
    warnings.push(
      `cellHeight*rows=${cellHeight * args.rows} \u4E0E\u56FE\u96C6\u9AD8 ${sheetHeightOut} \u5DEE ${sheetHeightOut - cellHeight * args.rows}px\uFF08\u7F29\u653E\u53D6\u6574\uFF09`
    );
  }
  let measured;
  let decoded;
  if (args.format === "png") {
    try {
      decoded = decodePng(buffer);
      const raw = measureSheet(
        { width: decoded.width, height: decoded.height, rgba: decoded.rgba },
        {
          cols: args.cols,
          rows: args.rows,
          cellWidth: cellWidth ?? Math.max(1, Math.round(decoded.width / args.cols)),
          cellHeight: cellHeight ?? Math.max(1, Math.round(decoded.height / args.rows))
        }
      );
      warnings.push(...raw.warnings);
      const basis = measuredBasisOf(raw, decoded, { ...args.span ? { span: args.span } : {}, ...args.spanBasis ? { spanBasis: args.spanBasis } : {}, scaled });
      warnings.push(...basis.warnings);
      measured = {
        ...raw,
        bboxHeight: basis.bboxHeight,
        semanticHeight: basis.semanticHeight,
        basis: basis.basis,
        charHeightPx: basis.charHeightPx
      };
      const mismatch = measuredMismatchWarning(scaled.achievedPx, basis.bboxHeight);
      if (mismatch) warnings.push(mismatch);
    } catch (error) {
      warnings.push(
        `\u6210\u54C1\u5B9E\u6D4B\u5931\u8D25\uFF08${String(error?.message ?? error).slice(0, 120)}\uFF09\uFF1A\u8FD9\u5F20\u56FE\u6CA1\u80FD\u81EA\u8BC1\uFF0C\u522B\u53EA\u4FE1 achievedPx`
      );
      measured = void 0;
    }
  } else {
    warnings.push("format=webp \u89E3\u4E0D\u56DE\u50CF\u7D20\uFF1A\u8FD9\u6B21\u6CA1\u6709 measured\uFF08\u6210\u54C1\u5B9E\u6D4B\uFF09\uFF0C\u8981\u9A8C\u8EAB\u9AD8\u8BF7\u7528 png \u5BFC\u51FA");
  }
  return {
    scaled,
    anchor: anchorOut.anchor,
    anchorWritten: anchorOut.written,
    built,
    buffer,
    ...decoded ? { decoded } : {},
    ...measured ? { measured } : {},
    cellWidth,
    cellHeight,
    warnings
  };
}
async function correctOnce(args) {
  const { first, target } = args;
  if (args.correctionEnabled === false) return { pass: first };
  if (args.format !== "png" || !first.measured) return { pass: first };
  const before = first.measured.charHeightPx;
  const factor = correctionFactorOf(target, before);
  if (factor === null) {
    return { pass: first, correction: { passes: 0, basis: first.measured.basis ?? "bbox", before, after: before, target } };
  }
  const requested = Math.max(1, Math.round(target * factor));
  const second = await args.run(requested);
  const after = second.measured?.charHeightPx ?? before;
  const correction = {
    passes: 1,
    basis: second.measured?.basis ?? first.measured.basis ?? "bbox",
    before,
    after,
    target
  };
  const residual = correctionResidualWarning(target, after);
  if (residual) second.warnings.push(residual);
  return { pass: second, correction };
}
function createSpriteService(options) {
  const log = options.log;
  const idleMs = options.idleMs ?? 5 * 60 * 1e3;
  const videos = /* @__PURE__ */ new Map();
  let session;
  let toolServer;
  let toolOrigin = "";
  let idleTimer;
  let launching;
  let stopped = false;
  let lastPrepare;
  let framesLost = false;
  const touch = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      idleTimer = void 0;
      void recycle("\u7A7A\u95F2\u8D85\u65F6");
    }, idleMs);
    if (typeof idleTimer === "object" && idleTimer !== null && "unref" in idleTimer) {
      ;
      idleTimer.unref?.();
    }
  };
  const recycle = async (why) => {
    const current = session;
    const hadFrames = lastPrepare !== void 0;
    session = void 0;
    lastPrepare = void 0;
    if (hadFrames) framesLost = true;
    if (current) {
      log("\u5173\u6389\u5E8F\u5217\u5E27\u6D4F\u89C8\u5668", { why });
      await current.close().catch(() => void 0);
    }
  };
  const ensureSession = async () => {
    if (stopped) throw new Error("\u5E8F\u5217\u5E27\u670D\u52A1\u5DF2\u505C\u673A");
    if (session) {
      touch();
      return session;
    }
    if (launching) return launching;
    launching = (async () => {
      if (!toolServer) {
        const started = await startToolServer(options.toolHtmlPath, videos);
        toolServer = started.server;
        toolOrigin = started.origin;
      }
      const created = await launchBrowser({
        toolUrl: `${toolOrigin}${PAGE_ROUTE}`,
        ...options.browserPath ? { executable: options.browserPath } : {},
        log
      });
      session = created;
      touch();
      return created;
    })();
    try {
      return await launching;
    } finally {
      launching = void 0;
    }
  };
  const bridge = async (name, ...args) => {
    const active = await ensureSession();
    touch();
    const expression = `(async () => {
      const api = window.__spriteAgent
      if (!api || !api.${name}) return { ok: false, error: '\u9875\u9762\u6CA1\u6709 __spriteAgent.${name}\uFF08\u6865\u63A5\u7248\u672C\u8FC7\u65E7\uFF1F\uFF09' }
      try { return await api.${name}(${args.map((arg) => JSON.stringify(arg ?? null)).join(", ")}) }
      catch (error) { return { ok: false, error: String(error && error.message || error) } }
    })()`;
    const answer = await active.evaluate(expression, 6e5);
    if (!answer || answer.ok !== true) {
      const raw = String(answer?.error ?? `${name} \u5931\u8D25\uFF08\u9875\u9762\u6CA1\u6709\u8FD4\u56DE ok\uFF09`);
      if (framesLost) {
        throw new Error(
          `\u4F1A\u8BDD\u5DF2\u7A7A\u95F2\u56DE\u6536\uFF08\u8D85\u8FC7 ${Math.round(idleMs / 6e4)} \u5206\u949F\u65E0\u64CD\u4F5C\uFF09\uFF0C\u5E27\u6570\u636E\u5DF2\u91CA\u653E\uFF0C\u8BF7\u91CD\u65B0 sprite_prepare\u3002\u539F\u59CB\u9519\u8BEF\uFF1A${raw}`
        );
      }
      throw new Error(raw);
    }
    return answer;
  };
  const hasBridge = async (name) => {
    const active = await ensureSession();
    touch();
    return active.evaluate(`!!(window.__spriteAgent && window.__spriteAgent.${name})`, 1e4);
  };
  const outDirOf = (override) => {
    const dir = override && override.trim() !== "" ? override.trim() : options.outDir;
    mkdirSync(dir, { recursive: true });
    return dir;
  };
  const debugDirOf = (override) => {
    const dir = path3.join(outDirOf(override), "_debug");
    mkdirSync(dir, { recursive: true });
    return dir;
  };
  const writeDataUrl = (dataUrl, target) => {
    const buffer = dataUrlToBuffer(dataUrl);
    if (!buffer) throw new Error("\u9875\u9762\u8FD4\u56DE\u7684\u56FE\u7247\u4E0D\u662F base64 dataURL");
    mkdirSync(path3.dirname(target), { recursive: true });
    writeFileSync2(target, buffer);
    return buffer.byteLength;
  };
  const worstOf = async (frames, sampleLimit = 8) => {
    const total = Math.max(1, frames);
    const picks = /* @__PURE__ */ new Set([0]);
    const step = Math.max(1, Math.floor(total / sampleLimit));
    for (let i = 0; i < total; i += step) picks.add(i);
    picks.add(total - 1);
    const bucket = [];
    let firstStats;
    let border;
    for (const frame of [...picks].slice(0, sampleLimit + 1)) {
      try {
        const one3 = await bridge("keyedDataURL", frame);
        const buffer = dataUrlToBuffer(one3.dataURL);
        if (!buffer) continue;
        const stats = analyzeSpritePng(buffer);
        if (!firstStats) firstStats = stats;
        bucket.push({ frame, stats });
        try {
          const edge = borderOpaqueRatio(buffer);
          if (!border || edge.ratio > border.ratio) border = { ratio: edge.ratio, frame, bandPx: edge.bandPx };
        } catch {
        }
      } catch {
      }
    }
    const worst = pickWorst(bucket);
    return {
      ...worst ? { worst } : {},
      ...firstStats ? { stats: firstStats } : {},
      ...border ? { border } : {}
    };
  };
  const keytedParamsOf = async () => {
    try {
      const state = await bridge("keyState");
      const params = state.params ? { ...state.params, ...state.mode ? { mode: state.mode } : {} } : void 0;
      return { ...params ? { params } : {}, keyedCount: Number(state.keyedCount ?? 0) };
    } catch {
      return { keyedCount: -1 };
    }
  };
  const readFramePixels = async (opts, cache) => {
    const source = opts.source === "raw" ? "raw" : "keyed";
    const frame = Math.max(0, Math.floor(Number(opts.frame ?? 0)));
    if (!Number.isFinite(frame)) throw new Error(`\u5E27\u53F7\u4E0D\u662F\u6570\u5B57\uFF1A${String(opts.frame)}`);
    const key = `${source}:${frame}`;
    const cached = cache?.get(key);
    if (cached) return cached;
    const bridgeName = source === "raw" ? "frameDataURL" : "keyedDataURL";
    const answer = await bridge(bridgeName, frame);
    const buffer = dataUrlToBuffer(answer?.dataURL);
    if (!buffer) throw new Error(`\u7B2C ${frame} \u5E27\uFF08${source}\uFF09\u6CA1\u62FF\u5230 PNG dataURL\uFF0C\u8BFB\u4E0D\u51FA\u50CF\u7D20`);
    const decoded = decodePng(buffer);
    const image = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
    cache?.set(key, image);
    return image;
  };
  const frameLimitFor = (width, height) => {
    const budget = 720 * 966;
    const pixels = Math.max(1, Math.round(width) * Math.round(height));
    return Math.max(6, Math.min(24, Math.round(24 * budget / pixels)));
  };
  const framesOf = (spec, limit) => {
    const warnings = [];
    if (Array.isArray(spec)) {
      const frames = [
        ...new Set(
          spec.map((value) => Math.floor(Number(value))).filter((value) => Number.isFinite(value) && value >= 0)
        )
      ].sort((a, b) => a - b);
      if (frames.length === 0) throw new Error('frames \u662F\u7A7A\u6570\u7EC4\uFF1A\u8981\u4E48\u7ED9\u5E27\u53F7\uFF0C\u8981\u4E48\u5199 "all"');
      if (frames.length > limit) {
        warnings.push(`\u6309\u4F60\u7ED9\u7684 ${frames.length} \u5E27\u5168\u8DD1\uFF08\u8D85\u8FC7\u9ED8\u8BA4\u4E0A\u9650 ${limit} \u5E27\uFF0C\u4F1A\u66F4\u6162\uFF09`);
      }
      return { frames, warnings };
    }
    const total = lastPrepare?.frames ?? 0;
    if (total <= 0) {
      throw new Error(
        "\u4E0D\u77E5\u9053\u603B\u5E27\u6570\uFF1A\u672C\u6B21\u4F1A\u8BDD\u6CA1\u6709 sprite_prepare \u8BB0\u5F55\uFF08\u6216\u5E27\u5DF2\u88AB\u7A7A\u95F2\u56DE\u6536\uFF09\u3002\u8BF7\u663E\u5F0F\u7ED9\u5E27\u53F7\u5217\u8868\uFF0C\u6216\u91CD\u65B0 sprite_prepare\u3002"
      );
    }
    if (total <= limit) return { frames: Array.from({ length: total }, (_one, index) => index), warnings };
    const step = total / limit;
    const picked = [
      ...new Set(Array.from({ length: limit }, (_one, index) => Math.min(total - 1, Math.round(index * step))))
    ];
    warnings.push(
      `\u5E8F\u5217\u5171 ${total} \u5E27\uFF0C"all" \u9ED8\u8BA4\u53EA\u626B\u7B49\u95F4\u9694\u7684 ${picked.length} \u5E27\uFF08\u9884\u7B97\u6309 24 \u5E27\xD7720\xD7966 \u6298\u7B97\uFF09\uFF1B\u8981\u5168\u8DD1\u5C31\u663E\u5F0F\u7ED9 frames \u5217\u8868\u3002`
    );
    return { frames: picked, warnings };
  };
  const referenceImageOf = async (spec, source, cache) => {
    const imagePath = typeof spec?.imagePath === "string" ? spec.imagePath.trim() : "";
    if (imagePath !== "") {
      if (!existsSync2(imagePath)) throw new Error(`\u53C2\u8003\u56FE\u4E0D\u5B58\u5728\uFF1A${imagePath}`);
      const decoded = decodePng(readFileSync2(imagePath));
      return { image: { width: decoded.width, height: decoded.height, rgba: decoded.rgba } };
    }
    const frame = Math.max(0, Math.floor(Number(spec?.frame ?? 0)));
    return { image: await readFramePixels({ frame, source }, cache), frame };
  };
  const wantsAnchor = (args) => typeof args.anchorX === "number" || typeof args.anchorY === "number";
  const LOOP_VERIFY_PAIRS = 6;
  const loopScanOf = async (params) => {
    const startedAt = Date.now();
    const n = Math.max(1, Math.floor(Number(params.frames)));
    const fps = Number(params.fps) > 0 ? Number(params.fps) : 12;
    const maskMode = params.mask === "none" ? "none" : "body-core";
    const warnings = [];
    if (!(fps >= 10)) throw new Error(`\u5F53\u524D\u4F1A\u8BDD fps=${fps} \u592A\u4F4E\uFF08<10\uFF09\uFF1A\u5148 sprite_prepare \u5230 12fps \u518D\u626B`);
    if (n < 24) throw new Error(`\u5F53\u524D\u4F1A\u8BDD\u53EA\u6709 ${n} \u5E27\uFF08<24\uFF09\uFF1A\u5148 sprite_prepare \u5230 12fps\u3001\u65F6\u957F \u22652 \u79D2\u518D\u626B`);
    if (params.source === "raw") {
      warnings.push("\u8FD8\u6CA1 key_apply\uFF1A\u8FD9\u6B21\u7528\u539F\u5E27\u626B\uFF08\u7EFF\u5E55\u566A\u58F0\u4F1A\u538B\u4F4E\u81EA\u76F8\u5173\u7684\u5BF9\u6BD4\u5EA6\uFF09\u3002\u626B\u5B8C\u8BB0\u5F97\u6B63\u5E38\u62A0\u56FE\u518D\u5BFC\u51FA\u3002");
    }
    const keepInside = Math.min(LOOP_VERIFY_PAIRS + 2, n - 1);
    const keepIdx = /* @__PURE__ */ new Set([n - 1]);
    for (let i = 0; i <= keepInside; i++) keepIdx.add(i);
    const kept = /* @__PURE__ */ new Map();
    const small = [];
    for (let i = 0; i < n; i++) {
      const img = await readFramePixels({ frame: i, source: params.source });
      if (keepIdx.has(i)) kept.set(i, img);
      const down = downsample(img, LOOP_DOWNSAMPLE_FACTOR);
      small.push({ width: down.width, height: down.height, rgba: down.rgba });
    }
    const first = kept.get(0);
    if (!first) throw new Error("\u7B2C 0 \u5E27\u6CA1\u8BFB\u5230\uFF0C\u6CA1\u6CD5\u5EFA\u5171\u7528\u63A9\u819C");
    let mask = maskMode === "none" ? fullMask(first.width, first.height) : bodyCoreMask(first);
    if (maskMode !== "none" && maskArea(mask) < 16) {
      throw new Error('body-core \u63A9\u819C\u51E0\u4E4E\u662F\u7A7A\u7684\uFF08alpha \u6CA1\u547D\u4E2D\u4EFB\u4F55\u50CF\u7D20\uFF09\uFF1A\u5148 key_apply \u62A0\u56FE\uFF0C\u6216\u663E\u5F0F\u4F20 mask:"none"');
    }
    const smallMask = downsampleMask2(mask, LOOP_DOWNSAMPLE_FACTOR);
    if (maskArea(smallMask) < 4) {
      throw new Error(`\u964D\u5230 1/${LOOP_DOWNSAMPLE_FACTOR} \u540E\u63A9\u819C\u91CC\u51E0\u4E4E\u6CA1\u6709\u524D\u666F\u50CF\u7D20\uFF08\u89D2\u8272\u592A\u5C0F\uFF09\uFF1A\u6362 mask:"none" \u518D\u626B`);
    }
    const range = scanRangeFor(n, fps, params.minPeriodSec ?? 2);
    warnings.push(...range.warnings);
    const curve = autocorrelation(small, smallMask, { lo: range.lo, hi: range.hi });
    const pick = pickPeriod(curve);
    const pixelsOf = async (index) => {
      const hit = kept.get(index);
      if (hit) return hit;
      const img = await readFramePixels({ frame: index, source: params.source });
      kept.set(index, img);
      return img;
    };
    const scoreAt = async (L) => {
      const pairs = Math.max(1, Math.min(LOOP_VERIFY_PAIRS, n - L));
      let sum = 0;
      for (let i = 0; i < pairs; i++) sum += frameDiff(await pixelsOf(i), await pixelsOf(i + L), mask);
      return sum / pairs;
    };
    let periodFrames = pick.L;
    let fullScore = await scoreAt(periodFrames);
    for (const neighbor of [pick.L - 1, pick.L + 1]) {
      if (neighbor < range.lo || neighbor > range.hi) continue;
      const score = await scoreAt(neighbor);
      if (score < fullScore) {
        periodFrames = neighbor;
        fullScore = score;
      }
    }
    if (periodFrames !== pick.L) {
      warnings.push(
        `\u5168\u5206\u8FA8\u7387\u590D\u6838\u628A\u5468\u671F\u4ECE L=${pick.L}\uFF081/${LOOP_DOWNSAMPLE_FACTOR} \u5206\u8FA8\u7387\u4E0A\u7684\u6700\u4F18\uFF09\u6539\u6210 L=${periodFrames}\uFF1A\u964D\u91C7\u6837\u91CF\u5316\u8BEF\u5DEE`
      );
    }
    for (const divisor of [2, 3]) {
      const candidate = Math.round(periodFrames / divisor);
      if (candidate < 2 || candidate >= range.lo) continue;
      const candidateScore = await scoreAt(candidate);
      const suspect = multipleSuspectWarning(periodFrames, fullScore, divisor, candidateScore, range.lo, fps);
      if (suspect) {
        warnings.push(suspect);
        break;
      }
    }
    let adjacentSum = 0;
    const adjPairs = Math.max(1, Math.min(LOOP_VERIFY_PAIRS, n - 1));
    for (let i = 0; i < adjPairs; i++) adjacentSum += frameDiff(await pixelsOf(i), await pixelsOf(i + 1), mask);
    const adjacent = adjacentSum / adjPairs;
    if (adjacent <= 0) {
      throw new Error(
        '\u63A9\u819C\u5185\u76F8\u90BB\u5E27\u9010\u50CF\u7D20\u5B8C\u5168\u76F8\u540C\uFF08\u9759\u6B62\u753B\u9762\uFF09\uFF1A\u91CF\u4E0D\u51FA\u5468\u671F\uFF0C\u522B\u6309\u5FAA\u73AF\u5904\u7406\u3002\u786E\u8BA4\u89C6\u9891\u91CC\u89D2\u8272\u771F\u7684\u5728\u52A8\uFF0C\u6216\u6362 mask:"none" \u91CD\u626B'
      );
    }
    const firstLast = frameDiff(await pixelsOf(n - 1), await pixelsOf(0), mask);
    const closureScore = round4(firstLast / adjacent);
    const suggested = suggestFps(periodFrames, fps, params.targetMultiples ?? [24, 48]);
    return finalizeLoopScan({
      periodFrames,
      fps,
      suggested,
      curve,
      closureScore,
      confidence: pick.confidence,
      ...pick.reason ? { reason: pick.reason } : {},
      warnings,
      scanned: {
        frames: n,
        fps,
        mask: maskMode,
        source: params.source,
        downsample: LOOP_DOWNSAMPLE_FACTOR,
        candidates: curve.length,
        range: { lo: range.lo, hi: range.hi }
      },
      elapsedMs: Date.now() - startedAt
    });
  };
  const prepareLooped = async (params) => {
    const warnings = [];
    const preRange = await bridge(
      "setRange",
      params.start,
      params.end,
      params.preFps
    );
    const start = Number(preRange?.start ?? params.start);
    const end = Number(preRange?.end ?? params.end);
    const preFps = Number(preRange?.fps ?? params.preFps);
    if (Math.abs(end - start) < 2) {
      warnings.push(`\u9884\u91C7\u6837\u533A\u95F4\u53EA\u6709 ${round4(Math.abs(end - start))}s\uFF08<2 \u79D2\uFF09\uFF1A\u5468\u671F\u53EF\u80FD\u91CF\u4E0D\u51C6\uFF0C\u5EFA\u8BAE\u7ED9\u66F4\u5927\u7684 end`);
    }
    const pre = await bridge("extract");
    const preFrames = Number(pre.count ?? 0);
    let width = Number(pre.width ?? 0);
    let height = Number(pre.height ?? 0);
    if (preFrames <= 0) throw new Error("\u9884\u91C7\u6837\u62BD\u5E27\u7ED3\u679C\u662F 0 \u5E27\uFF1A\u68C0\u67E5 start/end \u4E0E fps");
    if (preFrames < 24) {
      throw new Error(
        `\u9884\u91C7\u6837\u53EA\u6709 ${preFrames} \u5E27\uFF08<24\uFF09\uFF1A\u5FAA\u73AF\u95ED\u5408\u81F3\u5C11\u8981 2 \u79D2 \xD7 12fps\u3002\u628A end-start \u62C9\u957F\u5230 \u22652 \u79D2\uFF0C\u6216\u628A fps \u63D0\u5230 12 \u4EE5\u4E0A\u518D\u6765`
      );
    }
    lastPrepare = { frames: preFrames, width, height, fps: preFps };
    framesLost = false;
    const keyed = await keytedParamsOf();
    const scan = await loopScanOf({
      fps: preFps,
      frames: preFrames,
      source: keyed.keyedCount > 0 ? "keyed" : "raw",
      ...params.loop.mask ? { mask: params.loop.mask } : {},
      ...typeof params.loop.minPeriodSec === "number" ? { minPeriodSec: params.loop.minPeriodSec } : {},
      ...Array.isArray(params.loop.targetMultiples) ? { targetMultiples: params.loop.targetMultiples } : {}
    });
    warnings.push(...scan.warnings);
    if (scan.confidence === "low") {
      throw new Error(
        `\u5468\u671F\u4E0D\u6E05\u6670\uFF0C\u6CA1\u6709\u6309\u5468\u671F\u91CD\u91C7\uFF08${scan.reason ?? "\u81EA\u76F8\u5173\u66F2\u7EBF\u5E73\u7F13"}\uFF09\u3002\u8FD9\u6BB5\u52A8\u753B\u66F4\u9002\u5408\u5F53\u4E00\u6B21\u6027\u52A8\u4F5C\uFF1A\u53BB\u6389 loop \u91CD\u65B0 sprite_prepare\uFF1B\u786E\u8BA4\u5B83\u786E\u5B9E\u5FAA\u73AF\u5C31\u8C03\u5C0F loop.minPeriodSec \u518D\u8BD5`
      );
    }
    const multiples = Array.isArray(params.loop.targetMultiples) ? params.loop.targetMultiples : [24, 48];
    let targetFrames = scan.targetFrames;
    if (params.loop.targetFrames !== void 0) {
      const wanted = Math.floor(Number(params.loop.targetFrames));
      if (!Number.isFinite(wanted) || wanted < 2) {
        throw new Error(`loop.targetFrames \u5FC5\u987B\u662F \u22652 \u7684\u6574\u6570\uFF08\u6536\u5230 ${String(params.loop.targetFrames)}\uFF09`);
      }
      targetFrames = wanted;
      if (!multiples.includes(wanted)) {
        warnings.push(
          `loop.targetFrames=${wanted} \u4E0D\u5728\u5019\u9009 ${JSON.stringify(multiples)} \u91CC\uFF1A\u80FD\u4EA4\u4ED8\uFF0C\u4F46 8\xD76=48 / 8\xD73=24 \u8FD9\u7C7B\u7F51\u683C\u4F1A\u591A\u51FA\u7A7A\u4F4D`
        );
      }
    }
    const fpsNew = round4(targetFrames / scan.periodSec);
    const loopEnd = round4(start + scan.periodSec);
    if (loopEnd > end + 1e-6) {
      warnings.push(`\u5468\u671F ${scan.periodSec}s \u8D85\u51FA\u9884\u91C7\u6837\u533A\u95F4 ${start}\u2192${end}s\uFF1A\u91CD\u91C7\u4F1A\u7528\u5230\u533A\u95F4\u5916\u7684\u753B\u9762\uFF08\u5230\u7247\u5C3E\u4F1A\u88AB\u5939\u77ED\uFF09`);
    }
    await bridge("setRange", start, loopEnd, fpsNew);
    const re = await bridge("extract");
    const frames = Number(re.count ?? 0);
    width = Number(re.width ?? width);
    height = Number(re.height ?? height);
    lastPrepare = { frames, width, height, fps: fpsNew, looped: true };
    framesLost = false;
    if (frames !== targetFrames) {
      throw new Error(
        `\u6309\u5468\u671F\u91CD\u91C7\u540E\u5E94\u662F ${targetFrames} \u5E27\uFF0C\u5B9E\u9645\u62BD\u5230 ${frames} \u5E27\uFF08\u5468\u671F ${scan.periodSec}s \u2192 ${fpsNew}fps\uFF0C\u533A\u95F4 ${start}\u2192${loopEnd}s\uFF09\uFF1A\u5468\u671F\u6216\u91C7\u6837\u7387\u7B97\u9519\u4E86\uFF08\u7247\u5C3E\u5939\u77ED / \u5E27\u7387\u53D6\u6574\uFF09\uFF0C\u522B\u62FF\u8FD9\u6279\u5E27\u4EA4\u4ED8`
      );
    }
    let firstFrame;
    let prev;
    let lastFrame;
    let maskImage;
    let adjacentSum = 0;
    let adjPairs = 0;
    for (let i = 0; i < frames; i++) {
      const img = await readFramePixels({ frame: i, source: "raw" });
      if (!firstFrame) {
        firstFrame = img;
        maskImage = params.loop.mask === "none" ? fullMask(img.width, img.height) : bodyCoreMask(img);
        if (maskImage && maskArea(maskImage) < 16) {
          maskImage = fullMask(img.width, img.height);
          warnings.push("body-core \u63A9\u819C\u51E0\u4E4E\u662F\u7A7A\u7684\uFF08\u8FD8\u6CA1\u62A0\u56FE\uFF09\uFF0C\u95ED\u5408\u5EA6\u6539\u6210\u6574\u5E45\u7B97");
        }
      }
      if (prev && maskImage) {
        adjacentSum += frameDiff(prev, img, maskImage);
        adjPairs++;
      }
      prev = img;
      lastFrame = img;
    }
    const adjacent = adjPairs > 0 ? adjacentSum / adjPairs : 0;
    const firstLast = lastFrame && firstFrame && maskImage ? frameDiff(lastFrame, firstFrame, maskImage) : 0;
    const closure = closureOf(firstLast, adjacent);
    if (!closure.ok) {
      warnings.push(`\u9996\u5C3E\u5DEE ${closure.firstLastDiff} \u4E0E\u76F8\u90BB\u5E27\u5DEE ${closure.adjacentDiff} \u4E0D\u540C\u91CF\u7EA7\uFF0C\u5FAA\u73AF\u6CA1\u95ED\u5408`);
    }
    return {
      ok: true,
      frames,
      width,
      height,
      video: params.video,
      transport: params.transport,
      fps: fpsNew,
      periodSec: scan.periodSec,
      loopClosed: closure.ok,
      loop: {
        periodFrames: scan.periodFrames,
        targetFrames,
        suggestedFps: scan.suggestedFps,
        confidence: scan.confidence,
        closure
      },
      warnings
    };
  };
  return {
    get busy() {
      return session !== void 0;
    },
    async prepare(args) {
      const videoPath = String(args.videoPath ?? "").trim();
      if (videoPath === "") throw new Error("\u9700\u8981\u89C6\u9891\u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF08videoPath\uFF09");
      const stat = statSync(videoPath);
      if (stat.size === 0) throw new Error(`\u89C6\u9891\u6587\u4EF6\u662F\u7A7A\u7684\uFF1A${videoPath}`);
      if (stat.size > MAX_VIDEO_BYTES) throw new Error(`\u89C6\u9891\u592A\u5927\uFF08>200MB\uFF09\uFF0C\u5148\u88C1\u4E00\u6BB5\u518D\u6765\uFF1A${videoPath}`);
      await ensureSession();
      let loaded;
      let transport = "http";
      if (await hasBridge("loadVideoUrl")) {
        const token = randomBytes(9).toString("hex");
        videos.set(token, videoPath);
        try {
          loaded = await bridge("loadVideoUrl", `${toolOrigin}${VIDEO_ROUTE}${token}`, path3.basename(videoPath));
        } finally {
          setTimeout(() => videos.delete(token), 5e3);
        }
        if (loaded.ok !== true) {
          transport = "base64";
          loaded = await bridge(
            "loadVideoBase64",
            readFileSync2(videoPath).toString("base64"),
            path3.basename(videoPath)
          );
        }
      } else {
        transport = "base64";
        loaded = await bridge(
          "loadVideoBase64",
          readFileSync2(videoPath).toString("base64"),
          path3.basename(videoPath)
        );
      }
      if (loaded.ok !== true) throw new Error(loaded.error ?? "\u89C6\u9891\u6CA1\u80FD\u8F7D\u5165\u9875\u9762");
      if (args.loop !== void 0) {
        return await prepareLooped({
          video: String(loaded.name ?? path3.basename(videoPath)),
          transport,
          start: args.start ?? 0,
          end: args.end ?? 4,
          preFps: args.fps ?? 12,
          loop: args.loop ?? {}
        });
      }
      const fpsUsed = args.fps ?? 12;
      await bridge("setRange", args.start ?? 0, args.end ?? 4, fpsUsed);
      const extracted = await bridge("extract");
      const frames = Number(extracted.count ?? 0);
      const width = Number(extracted.width ?? 0);
      const height = Number(extracted.height ?? 0);
      if (frames <= 0) throw new Error("\u62BD\u5E27\u7ED3\u679C\u662F 0 \u5E27\uFF1A\u68C0\u67E5\u65F6\u95F4\u533A\u95F4\uFF08start/end\uFF09\u4E0E fps");
      lastPrepare = { frames, width, height, fps: fpsUsed };
      framesLost = false;
      return { ok: true, frames, width, height, video: String(loaded.name ?? path3.basename(videoPath)), transport };
    },
    async loopScan(args) {
      const prepared = lastPrepare;
      if (!prepared) {
        throw new Error("\u8FD8\u6CA1\u6709\u5E27\uFF1A\u5148 sprite_prepare\uFF0812fps\u3001\u226524 \u5E27\uFF09\u518D\u626B\u5468\u671F");
      }
      const extraWarnings = [];
      if (typeof args.preFps === "number" && Math.abs(args.preFps - prepared.fps) > 0.01) {
        extraWarnings.push(
          `preFps=${args.preFps} \u4E0E\u4F1A\u8BDD\u5B9E\u9645 fps=${prepared.fps} \u4E0D\u4E00\u81F4\uFF1A\u5468\u671F\u6362\u7B97\u4E00\u5F8B\u7528\u4F1A\u8BDD\u5B9E\u9645\u5E27\u7387\uFF08\u5E27\u5C31\u662F\u6309\u5B83\u62BD\u7684\uFF09`
        );
      }
      const keyed = await keytedParamsOf();
      const result = await loopScanOf({
        fps: prepared.fps,
        frames: prepared.frames,
        source: keyed.keyedCount > 0 ? "keyed" : "raw",
        ...args.mask === "none" || args.mask === "body-core" ? { mask: args.mask } : {},
        ...typeof args.minPeriodSec === "number" ? { minPeriodSec: args.minPeriodSec } : {},
        ...Array.isArray(args.targetMultiples) ? { targetMultiples: args.targetMultiples } : {}
      });
      return extraWarnings.length > 0 ? { ...result, warnings: [...extraWarnings, ...result.warnings] } : result;
    },
    async probeColor(args) {
      const answer = await bridge("probeColor", {
        ...typeof args.frame === "number" ? { frame: args.frame } : {},
        ...typeof args.bandPx === "number" ? { bandPx: args.bandPx } : {}
      });
      return answer;
    },
    async keyPreview(args) {
      const frame = Math.max(0, Math.floor(args.frame ?? 0));
      const params = { ...args };
      delete params.frame;
      await bridge("setKeyParams", params);
      const preview = await bridge("keyPreview", frame);
      const buffer = dataUrlToBuffer(preview.dataURL);
      if (!buffer) throw new Error("\u9875\u9762\u6CA1\u8FD4\u56DE\u9884\u89C8\u56FE\uFF08dataURL \u4E3A\u7A7A\uFF09");
      const dir = outDirOf();
      const previewPath = path3.join(dir, `preview-${frame}.png`);
      writeFileSync2(previewPath, buffer);
      let maskPath;
      try {
        const mask = await bridge("maskDataURL", frame);
        const maskBuffer = dataUrlToBuffer(mask.dataURL);
        if (maskBuffer) {
          maskPath = path3.join(dir, `mask-${frame}.png`);
          writeFileSync2(maskPath, maskBuffer);
        }
      } catch {
      }
      const after = await keytedParamsOf();
      return {
        ok: true,
        frame,
        stats: analyzeSpritePng(buffer),
        previewPath,
        ...maskPath ? { maskPath } : {},
        ...after.params ? { appliedParams: after.params } : {},
        // preview 之后 keyed 缓存必然被清（P2），这里说清楚，免得调用方以为还能直接 export。
        ignored: []
      };
    },
    async keyApply(args) {
      const params = { ...args };
      delete params.indices;
      delete params.probeFrames;
      await bridge("setKeyParams", params);
      const applied = await bridge(
        "keyApply",
        args.indices ?? null
      );
      const frames = Number(applied.frames ?? 0);
      const state = await keytedParamsOf();
      if (state.keyedCount === 0) {
        throw new Error("keyApply \u8DD1\u5B8C\u4F46\u62A0\u56FE\u7F13\u5B58\u662F\u7A7A\u7684\u2014\u2014\u9875\u9762\u90A3\u8FB9\u51FA\u4E86\u95EE\u9898\uFF0C\u5148\u522B export");
      }
      const sampled = await worstOf(frames, args.probeFrames ?? 8);
      const warnings = [];
      if (applied.autoEnabled === true) warnings.push("\u62A0\u56FE\u539F\u672C\u6CA1\u542F\u7528\uFF0C\u5DF2\u81EA\u52A8\u542F\u7528\uFF08\u5426\u5219\u62FC\u56FE\u4F1A\u7528\u539F\u5E27\uFF09");
      if (sampled.border) {
        const edgeWarning = borderOpaqueWarning(sampled.border, sampled.border.frame);
        if (edgeWarning) warnings.push(edgeWarning);
      }
      return {
        ok: true,
        frames,
        plateApplied: applied.plateApplied === true,
        keyedCount: state.keyedCount,
        ...sampled.stats ? { stats: sampled.stats } : {},
        ...sampled.worst ? { worst: sampled.worst } : {},
        ...state.params ? { appliedParams: state.params } : {},
        ignored: [],
        warnings
      };
    },
    async measure(args) {
      const frame = args.frame === "all" ? "all" : Math.max(0, Math.floor(args.frame ?? 0));
      const answer = await bridge("measure", {
        frame,
        ...args.source ? { source: args.source } : {},
        ...typeof args.alphaThreshold === "number" ? { alphaThreshold: args.alphaThreshold } : {},
        ...Array.isArray(args.landmarks) ? { landmarks: args.landmarks } : {}
      });
      let overlayPath;
      if (args.overlay !== false) {
        try {
          const lines = [];
          const box = answer.alphaBBox;
          if (box) {
            lines.push(
              { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y0, color: "#ff0000", label: "top" },
              { x0: box.x0, y0: box.y1 - 1, x1: box.x1, y1: box.y1 - 1, color: "#00aaff", label: "sole" },
              { x0: box.x0, y0: box.y0, x1: box.x0, y1: box.y1, color: "#00ff88" },
              { x0: box.x1 - 1, y0: box.y0, x1: box.x1 - 1, y1: box.y1, color: "#00ff88" }
            );
          }
          for (const mark of answer.landmarks ?? []) {
            if (mark.px === null || mark.py === null) continue;
            lines.push({ x0: mark.px - 8, y0: mark.py, x1: mark.px + 8, y1: mark.py, color: "#ffcc00" });
            lines.push({ x0: mark.px, y0: mark.py - 8, x1: mark.px, y1: mark.py + 8, color: "#ffcc00" });
          }
          const texts = [
            {
              x: 8,
              y: 8,
              text: box ? `bbox=${box.x0},${box.y0},${box.x1 - box.x0}x${box.y1 - box.y0} h=${answer.contentHeight}` : "bbox=null",
              color: "#ffffff"
            }
          ];
          const overlay = await bridge("overlay", {
            frame: typeof frame === "number" ? frame : 0,
            lines,
            texts
          });
          const dir = debugDirOf();
          overlayPath = path3.join(dir, `measure-${typeof frame === "number" ? frame : "all"}-${Date.now()}.png`);
          writeDataUrl(overlay.dataURL, overlayPath);
        } catch {
        }
      }
      return { ...answer, ...overlayPath ? { overlayPath } : {} };
    },
    async verify(args) {
      const metas = Array.isArray(args.metas) ? [...args.metas] : [];
      for (const raw of Array.isArray(args.paths) ? args.paths : []) {
        const target = String(raw ?? "").trim();
        if (!target) continue;
        const abs = path3.isAbsolute(target) ? target : path3.join(outDirOf(), target);
        let stat;
        try {
          stat = statSync(abs);
        } catch {
          throw new Error(`\u627E\u4E0D\u5230\u8FD9\u4E2A\u8DEF\u5F84\uFF1A${abs}`);
        }
        const files = stat.isDirectory() ? readdirSync(abs).filter((name) => name.toLowerCase().endsWith(".json")).sort().map((name) => path3.join(abs, name)) : [abs];
        if (files.length === 0) throw new Error(`\u8FD9\u4E2A\u76EE\u5F55\u91CC\u6CA1\u6709 .json\uFF1A${abs}`);
        for (const file of files) {
          let parsed;
          try {
            parsed = JSON.parse(readFileSync2(file, "utf8"));
          } catch (error) {
            throw new Error(`\u8BFB\u4E0D\u4E86 meta\uFF08${file}\uFF09\uFF1A${String(error?.message ?? error).slice(0, 120)}`);
          }
          if (!parsed || typeof parsed !== "object") throw new Error(`\u8FD9\u4E2A\u6587\u4EF6\u4E0D\u662F meta \u5BF9\u8C61\uFF1A${file}`);
          metas.push(parsed);
        }
      }
      if (metas.length === 0) throw new Error("\u9700\u8981 metas\uFF08\u76F4\u63A5\u7ED9\uFF09\u6216 paths\uFF08meta.json \u6216\u76EE\u5F55\uFF09");
      return verifyConsistency(metas, {
        ...typeof args.referenceCharHeight === "number" ? { referenceCharHeight: args.referenceCharHeight } : {},
        ...typeof args.heightPct === "number" ? { heightPct: args.heightPct } : {},
        ...typeof args.anchorPx === "number" ? { anchorPx: args.anchorPx } : {}
      });
    },
    async baseline(args) {
      const raw = Array.isArray(args?.paths) ? args.paths : [];
      const wanted = raw.map((one3) => String(one3 ?? "").trim()).filter((one3) => one3 !== "");
      if (wanted.length === 0) throw new Error("\u9700\u8981 paths\uFF1A\u81F3\u5C11\u4E00\u5F20\u56FE\u96C6\u8DEF\u5F84\uFF08\u540C\u76EE\u5F55\u8FD8\u8981\u6709\u914D\u5957\u7684 meta.json\uFF09");
      const rawCellIndex = args.cellIndex ?? 0;
      let selector;
      if (typeof rawCellIndex === "number") {
        if (!Number.isFinite(rawCellIndex)) throw new Error(`cellIndex \u4E0D\u662F\u6709\u6548\u6570\u5B57\uFF1A${String(rawCellIndex)}`);
        selector = Math.max(0, Math.floor(rawCellIndex));
      } else if (rawCellIndex === "tallest" || rawCellIndex === "median") {
        selector = rawCellIndex;
      } else {
        throw new Error(`cellIndex \u53EA\u80FD\u662F\u683C\u53F7\uFF08\u6570\u5B57\uFF09\u6216 "tallest" / "median"\uFF08\u6536\u5230 ${JSON.stringify(rawCellIndex)}\uFF09`);
      }
      const mode = typeof selector === "number" ? "fixed" : selector;
      const inputs = [];
      const resolved = [];
      const warnings = [];
      const conventions = [];
      const selections = [];
      for (const target of wanted) {
        const abs = path3.isAbsolute(target) ? target : path3.join(outDirOf(), target);
        if (!existsSync2(abs)) throw new Error(`\u627E\u4E0D\u5230\u8FD9\u5F20\u56FE\u96C6\uFF1A${abs}`);
        let decoded;
        try {
          decoded = decodePng(readFileSync2(abs));
        } catch (error) {
          throw new Error(`\u8BFB\u4E0D\u4E86\u8FD9\u5F20\u56FE\u96C6\uFF08${abs}\uFF09\uFF1A${String(error?.message ?? error).slice(0, 150)}`);
        }
        const candidates = metaPathCandidates(abs);
        const metaFile = candidates.find((file) => existsSync2(file));
        if (!metaFile) {
          throw new Error(`\u627E\u4E0D\u5230\u540C\u540D meta.json\uFF1A${candidates.join(" / ")}\uFF08\u51C6\u7EF3\u56FE\u8981\u9760\u5B83\u62FF anchorX/anchorY/cellWidth/cellHeight\uFF0C\u4E0D\u8BB8\u731C\uFF09`);
        }
        let meta;
        try {
          const parsed = JSON.parse(readFileSync2(metaFile, "utf8"));
          if (!parsed || typeof parsed !== "object") throw new Error("\u4E0D\u662F\u5BF9\u8C61");
          meta = parsed;
        } catch (error) {
          throw new Error(`\u8BFB\u4E0D\u4E86 meta\uFF08${metaFile}\uFF09\uFF1A${String(error?.message ?? error).slice(0, 150)}`);
        }
        const numberOr = (key) => {
          const value = Number(meta[key]);
          return Number.isFinite(value) ? value : Number.NaN;
        };
        const cellWidth = numberOr("cellWidth");
        const cellHeight = numberOr("cellHeight");
        const anchorX = numberOr("anchorX");
        const metaAnchorY = numberOr("anchorY");
        const missing = [];
        if (!(cellWidth > 0)) missing.push("cellWidth");
        if (!(cellHeight > 0)) missing.push("cellHeight");
        if (!(anchorX >= 0 && anchorX <= 1)) missing.push("anchorX(0~1)");
        if (!(metaAnchorY >= 0 && metaAnchorY <= 1)) missing.push("anchorY(0~1)");
        if (missing.length > 0) {
          throw new Error(`meta \u91CC\u7F3A ${missing.join("/")}\uFF1A${metaFile}\uFF08\u8001\u4EA7\u7269\uFF1F\u91CD\u65B0 export \u4E00\u6B21\uFF0C\u6216\u624B\u5DE5\u8865\u4E0A\u518D\u8DD1\u51C6\u7EF3\u56FE\uFF09`);
        }
        const convention = typeof meta.anchorConvention === "string" ? meta.anchorConvention : "y-from-bottom";
        const anchorY = convention === "y-from-top" ? 1 - metaAnchorY : metaAnchorY;
        if (convention !== "y-from-bottom" && convention !== "y-from-top") {
          warnings.push(`${path3.basename(abs)} \u7684 anchorConvention \u662F\u300C${convention}\u300D\uFF0C\u6309 y-from-bottom \u5904\u7406`);
        }
        const topDownRaw = Number(meta.anchorYTopDown);
        conventions.push({
          name: path3.basename(abs),
          convention,
          anchorY,
          ...Number.isFinite(topDownRaw) ? { anchorYTopDown: topDownRaw } : {}
        });
        const cols = Number(meta.cols) > 0 ? Math.floor(Number(meta.cols)) : Math.max(1, Math.round(decoded.width / cellWidth));
        const rows = Number(meta.rows) > 0 ? Math.floor(Number(meta.rows)) : Math.max(1, Math.round(decoded.height / cellHeight));
        const name = typeof meta.name === "string" && meta.name.trim() !== "" ? meta.name.trim() : path3.basename(abs, path3.extname(abs));
        const image = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
        let cellIndex;
        if (typeof selector === "number") {
          if (selector >= cols * rows) {
            throw new Error(
              `cellIndex=${selector} \u8D85\u51FA\u7F51\u683C\uFF08${path3.basename(abs)} \u662F ${cols}\xD7${rows}\uFF0C\u6700\u5927\u5E8F\u53F7 ${cols * rows - 1}\uFF09`
            );
          }
          cellIndex = selector;
        } else {
          const picked = selectBaselineCell(image, { cols, rows, cellWidth, cellHeight }, selector);
          cellIndex = picked.cellIndex;
          if (picked.note) warnings.push(`${name}: ${picked.note}`);
          selections.push({ name, cellIndex, basis: picked.basis, heightPx: picked.heightPx });
        }
        if (typeof selector === "number") selections.push({ name, cellIndex, basis: "fixed", heightPx: 0 });
        inputs.push({ name, image, cellIndex, cols, cellWidth, cellHeight, anchorX, anchorY });
        resolved.push(abs);
      }
      warnings.push(...anchorConventionWarnings(conventions));
      const composed = composeBaseline(inputs, {
        ...typeof args.gap === "number" ? { gap: args.gap } : {},
        ...typeof args.background === "string" && args.background.trim() !== "" ? { background: args.background.trim() } : {},
        ...typeof args.padding === "number" ? { padding: args.padding } : {}
      });
      warnings.push(...composed.warnings);
      const root = typeof args.outDir === "string" && args.outDir.trim() !== "" ? args.outDir.trim() : commonParentDir(resolved);
      const debugDir = path3.join(root, "_debug");
      mkdirSync(debugDir, { recursive: true });
      const outPath = path3.join(debugDir, `baseline-${Date.now()}.png`);
      writeFileSync2(outPath, encodePng(composed.image));
      return {
        ok: true,
        path: outPath,
        width: composed.width,
        height: composed.height,
        baselineY: composed.baselineY,
        headTopY: composed.headTopY,
        background: composed.background,
        cellIndexUsed: { mode, perItem: selections },
        items: composed.items,
        warnings
      };
    },
    async match(args) {
      if (!args.templateRect || typeof args.templateRect !== "object") {
        throw new Error("\u9700\u8981 templateRect\uFF08\u6A21\u677F\u77E9\u5F62\uFF0C\u6E90\u5E27\u50CF\u7D20 {x,y,w,h}\uFF09");
      }
      const source = args.source === "raw" ? "raw" : "keyed";
      const templateFrame = Math.max(0, Math.floor(Number(args.templateFrame ?? args.inFrame ?? 0)));
      const inFrame = Math.max(0, Math.floor(Number(args.inFrame ?? templateFrame)));
      const cache = /* @__PURE__ */ new Map();
      const templatePixels = await readFramePixels({ frame: templateFrame, source }, cache);
      const template = cropRgba(templatePixels, args.templateRect);
      const imagePixels = inFrame === templateFrame ? templatePixels : await readFramePixels({ frame: inFrame, source }, cache);
      return matchTemplate(imagePixels, template, {
        ...args.searchRect ? { searchRect: args.searchRect } : {},
        ...typeof args.minScore === "number" ? { minScore: args.minScore } : {}
      });
    },
    async featureFit(args) {
      const specs = Array.isArray(args.templates) ? args.templates : [];
      if (specs.length === 0) {
        throw new Error("\u9700\u8981 templates\uFF1A\u81F3\u5C11 1 \u4E2A\u7279\u5F81\u6A21\u677F {rect:{x,y,w,h}}\uFF08\u5EFA\u8BAE 2 \u4E2A\u2014\u2014\u5355\u6A21\u677F\u53EA\u80FD\u5B9A\u5E73\u79FB\uFF09");
      }
      const templateSpecs = specs.map((one3, index) => {
        if (!one3 || typeof one3 !== "object" || !one3.rect) throw new Error(`templates[${index}] \u7F3A rect`);
        return { rect: one3.rect, ...typeof one3.weight === "number" ? { weight: one3.weight } : {} };
      });
      const source = args.source === "raw" ? "raw" : "keyed";
      const cache = /* @__PURE__ */ new Map();
      const ref = await referenceImageOf(args.reference, source, cache);
      const picked = framesOf(args.search?.frames ?? "all", frameLimitFor(ref.image.width, ref.image.height));
      const warnings = [...picked.warnings];
      let best;
      let seed2;
      const failed = [];
      for (const frame of picked.frames) {
        let pixels;
        try {
          pixels = await readFramePixels({ frame, source }, cache);
        } catch (error) {
          failed.push(`\u7B2C ${frame} \u5E27\u8BFB\u4E0D\u5230\uFF1A${String(error?.message ?? error).slice(0, 100)}`);
          continue;
        }
        let fit;
        try {
          fit = fitFeatureFrame(ref.image, pixels, {
            templates: templateSpecs,
            ...args.search?.scale ? { scale: args.search.scale } : {},
            ...seed2 ? { seed: seed2 } : {}
          });
        } catch (error) {
          failed.push(`\u7B2C ${frame} \u5E27\u7B97\u4E0D\u51FA\uFF1A${String(error?.message ?? error).slice(0, 100)}`);
          cache.clear();
          continue;
        }
        seed2 = { scale: fit.scale, positions: fit.perTemplate.map((one3) => ({ x: one3.x, y: one3.y })) };
        if (!best || fit.score > best.fit.score) best = { frame, fit, width: pixels.width, height: pixels.height };
        cache.clear();
      }
      if (!best) {
        throw new Error(`\u6CA1\u6709\u4EFB\u4F55\u4E00\u5E27\u80FD\u7B97\u7279\u5F81\u5339\u914D\uFF1A${failed.slice(0, 3).join("\uFF1B") || "\u5168\u90E8\u5E27\u90FD\u8BFB\u4E0D\u5230"}`);
      }
      if (failed.length > 0) warnings.push(`${failed.length} \u5E27\u6CA1\u7B97\u51FA\u6765\uFF0C\u5DF2\u8DF3\u8FC7\uFF08\u9996\u6761\uFF1A${failed[0]}\uFF09`);
      const graded = featureConfidence(best.fit.score, best.fit.residualPx);
      const transferredAnchor = wantsAnchor(args) ? {
        ...transferAnchor({
          anchorX: args.anchorX ?? 0.5,
          anchorY: args.anchorY ?? 0.5,
          refWidth: ref.image.width,
          refHeight: ref.image.height,
          scale: best.fit.scale,
          dx: best.fit.dx,
          dy: best.fit.dy,
          width: best.width,
          height: best.height
        }),
        anchorSource: "feature"
      } : void 0;
      return {
        frame: best.frame,
        scale: best.fit.scale,
        dx: best.fit.dx,
        dy: best.fit.dy,
        score: best.fit.score,
        residualPx: best.fit.residualPx,
        ...transferredAnchor ? { transferredAnchor } : {},
        perTemplate: best.fit.perTemplate,
        confidence: graded.confidence,
        ...graded.reason ? { reason: graded.reason } : {},
        ...warnings.length > 0 ? { warnings } : {}
      };
    },
    async silhouetteFit(args) {
      const source = args.source === "raw" ? "raw" : "keyed";
      const cache = /* @__PURE__ */ new Map();
      const ref = await referenceImageOf(args.reference, source, cache);
      const picked = framesOf(args.target?.frames ?? "all", frameLimitFor(ref.image.width, ref.image.height));
      const warnings = [...picked.warnings];
      const mask = args.mask === "raw" ? "raw" : "body-core";
      let best;
      const failed = [];
      for (const frame of picked.frames) {
        let pixels;
        try {
          pixels = await readFramePixels({ frame, source }, cache);
        } catch (error) {
          failed.push(`\u7B2C ${frame} \u5E27\u8BFB\u4E0D\u5230\uFF1A${String(error?.message ?? error).slice(0, 100)}`);
          continue;
        }
        let fit;
        try {
          fit = fitSilhouetteFrame(ref.image, pixels, {
            mask,
            ...args.search?.scale ? { scale: args.search.scale } : {},
            ...typeof args.alphaThreshold === "number" ? { alphaThreshold: args.alphaThreshold } : {}
          });
        } catch (error) {
          failed.push(`\u7B2C ${frame} \u5E27\u7B97\u4E0D\u51FA\uFF1A${String(error?.message ?? error).slice(0, 100)}`);
          cache.clear();
          continue;
        }
        if (fit.reason) {
          failed.push(`\u7B2C ${frame} \u5E27\uFF1A${fit.reason}`);
          cache.clear();
          continue;
        }
        if (!best || fit.iou > best.fit.iou) best = { frame, fit, width: pixels.width, height: pixels.height };
        cache.clear();
      }
      if (!best) {
        throw new Error(`\u6CA1\u6709\u4EFB\u4F55\u4E00\u5E27\u80FD\u7B97\u526A\u5F71\u62DF\u5408\uFF1A${failed.slice(0, 3).join("\uFF1B") || "\u5168\u90E8\u5E27\u90FD\u8BFB\u4E0D\u5230"}`);
      }
      if (failed.length > 0) warnings.push(`${failed.length} \u5E27\u6CA1\u7B97\u51FA\u6765\uFF0C\u5DF2\u8DF3\u8FC7\uFF08\u9996\u6761\uFF1A${failed[0]}\uFF09`);
      const graded = silhouetteConfidence(best.fit.iou);
      const transferredAnchor = graded.anchorSource !== null && wantsAnchor(args) ? {
        ...transferAnchor({
          anchorX: args.anchorX ?? 0.5,
          anchorY: args.anchorY ?? 0.5,
          refWidth: ref.image.width,
          refHeight: ref.image.height,
          scale: best.fit.scale,
          dx: best.fit.dx,
          dy: best.fit.dy,
          width: best.width,
          height: best.height
        }),
        anchorSource: graded.anchorSource
      } : null;
      return {
        frame: best.frame,
        iou: best.fit.iou,
        scale: best.fit.scale,
        dx: best.fit.dx,
        dy: best.fit.dy,
        transferredAnchor,
        confidence: graded.confidence,
        ...graded.reason ? { reason: graded.reason } : {},
        ...warnings.length > 0 ? { warnings } : {}
      };
    },
    async scaleTo(args) {
      return bridge("scaleTo", {
        ...typeof args.charHeightPx === "number" ? { charHeightPx: args.charHeightPx } : {},
        ...typeof args.targetCellHeight === "number" ? { targetCellHeight: args.targetCellHeight } : {},
        ...args.span ? { span: args.span } : {}
      });
    },
    async getAnchor() {
      return bridge("getAnchor");
    },
    async setAnchorPx(args) {
      return bridge("setAnchorPx", {
        ...typeof args.x === "number" ? { x: args.x } : {},
        ...typeof args.y === "number" ? { y: args.y } : {},
        ...args.convention ? { convention: args.convention } : {}
      });
    },
    async cleanup(args) {
      const trim = args.trim ?? {};
      let rect = null;
      const warnings = [];
      let watermarkCandidates;
      if (args.maskRect === "auto") {
        const maskMode = args.maskMode === "corner" ? "corner" : "auto";
        const detected = await bridge("detectWatermark", { mode: maskMode });
        watermarkCandidates = detected.rects ?? [];
        const eligible = watermarkCandidates.filter((row) => row.selected !== false);
        const best = [...eligible].filter((row) => (row.confidence ?? 0) >= WATERMARK_AUTO_CONFIDENCE).sort((a, b) => b.w * b.h - a.w * a.h)[0];
        const fallback = [...eligible].filter((row) => row.source === "corner").sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))[0];
        if (best) rect = { x: best.x, y: best.y, w: best.w, h: best.h };
        else if (fallback) rect = { x: fallback.x, y: fallback.y, w: fallback.w, h: fallback.h };
        const pageWarnings = Array.isArray(detected.warnings) ? detected.warnings.filter((row) => typeof row === "string") : [];
        if (pageWarnings.length) warnings.push(...pageWarnings);
        else if (!rect) warnings.push(detected.note || "\u6CA1\u68C0\u6D4B\u5230\u53EF\u4FE1\u7684\u6C34\u5370\u533A\u57DF\uFF0C\u8FD9\u6B21\u4E0D\u505A\u906E\u6321");
      } else if (args.maskRect && typeof args.maskRect === "object") {
        rect = args.maskRect;
      }
      await bridge("setMaskRect", rect);
      if (rect) await bridge("applyMask");
      const trimmed = await bridge("trim", trim);
      if (trimmed.ok === true) await bridge("applyTrim");
      return {
        ok: true,
        maskRect: rect,
        ...watermarkCandidates ? { watermarkCandidates } : {},
        trimBox: trimmed.box ?? null,
        mode: trimmed.mode ?? (trim.mode ?? "union"),
        pad: trimmed.pad ?? { top: 2, bottom: 2, left: 2, right: 2 },
        alphaThreshold: trimmed.alphaThreshold ?? trim.alphaThreshold ?? 32,
        unionFrames: trimmed.unionFrames ?? lastPrepare?.frames ?? 0,
        ...warnings.length ? { warnings } : {}
      };
    },
    async exportSheet(args) {
      const dir = outDirOf(args.outDir);
      const name = (args.name ?? "sheet").replace(/[\\/:*?"<>|]/g, "_");
      const format = args.format === "webp" ? "webp" : "png";
      const framesKnown = lastPrepare?.frames ?? 0;
      const autoGrid = framesKnown === 48 ? { cols: 8, rows: 6 } : gridFor(framesKnown || 48);
      const cols = Math.max(1, Math.floor(args.cols ?? autoGrid.cols));
      const rows = Math.max(1, Math.floor(args.rows ?? autoGrid.rows));
      const gridWarnings = framesKnown > 0 ? checkGridCapacity(framesKnown, cols, rows).warnings : [];
      const state = await keytedParamsOf();
      assertKeyedPresent(state.keyedCount);
      const target = typeof args.charHeightPx === "number" && Number.isFinite(args.charHeightPx) && args.charHeightPx > 0 ? args.charHeightPx : void 0;
      const passArgs = {
        call: bridge,
        cols,
        rows,
        format,
        ...typeof args.quality === "number" ? { quality: args.quality } : {},
        ...args.span ? { span: args.span } : {},
        ...args.spanBasis === "bbox" ? { spanBasis: "bbox" } : {},
        ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
        ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {}
      };
      let pass = await runExportPass({
        ...passArgs,
        ...target !== void 0 ? { charHeightPx: target } : {},
        ...typeof args.targetHeight === "number" ? { targetHeight: args.targetHeight } : {}
      });
      const names = defaultFileNames({
        name,
        cols,
        rows,
        format,
        ...args.fileName ? { fileName: args.fileName } : {},
        ...args.metaName ? { metaName: args.metaName } : {}
      });
      const withExt = names.file;
      const metaBase = names.meta;
      const targetDir = args.dirPerAction === true ? path3.join(dir, name) : dir;
      mkdirSync(targetDir, { recursive: true });
      const pngPath = path3.join(targetDir, withExt);
      const metaPath = path3.join(targetDir, metaBase);
      if (args.overwrite === false) {
        if (existsSync2(pngPath)) throw new Error(`\u76EE\u6807\u6587\u4EF6\u5DF2\u5B58\u5728\uFF0C\u4E14 overwrite=false\uFF1A${pngPath}`);
        if (existsSync2(metaPath)) throw new Error(`\u76EE\u6807\u6587\u4EF6\u5DF2\u5B58\u5728\uFF0C\u4E14 overwrite=false\uFF1A${metaPath}`);
      }
      let correction;
      if (target !== void 0) {
        const outcome = await correctOnce({
          first: pass,
          target,
          format,
          ...args.correction === false ? { correctionEnabled: false } : {},
          run: (requested) => runExportPass({
            ...passArgs,
            charHeightPx: requested,
            ...typeof args.targetHeight === "number" ? { targetHeight: args.targetHeight } : {}
          })
        });
        pass = outcome.pass;
        correction = outcome.correction;
      }
      const { scaled, built, buffer, decoded: decodedSheet, measured, anchor } = pass;
      const cellWidthOut = pass.cellWidth;
      const cellHeightOut = pass.cellHeight;
      const warnings = [...gridWarnings, ...pass.warnings];
      const tmpPng = `${pngPath}.tmp-${process.pid}`;
      writeFileSync2(tmpPng, buffer);
      renameSync(tmpPng, pngPath);
      let loopCheck;
      const wantsLoopCheck = args.loop === true || lastPrepare?.looped === true;
      if (wantsLoopCheck && format === "png" && decodedSheet && cellWidthOut && cellHeightOut) {
        const cells = framesKnown;
        if (cells >= 2) {
          try {
            const sheet = decodedSheet;
            const cellMask = fullMask(cellWidthOut, cellHeightOut);
            const cellAt = (index) => cropRgba(sheet, {
              x: index % cols * cellWidthOut,
              y: Math.floor(index / cols) * cellHeightOut,
              w: cellWidthOut,
              h: cellHeightOut
            });
            let adjacentSum = 0;
            for (let i = 0; i + 1 < cells; i++) adjacentSum += frameDiff(cellAt(i), cellAt(i + 1), cellMask);
            loopCheck = closureOf(frameDiff(cellAt(cells - 1), cellAt(0), cellMask), adjacentSum / (cells - 1));
            if (!loopCheck.ok) {
              warnings.push(
                `\u9996\u5C3E\u5DEE ${loopCheck.firstLastDiff} \u4E0E\u76F8\u90BB\u5E27\u5DEE ${loopCheck.adjacentDiff} \u4E0D\u540C\u91CF\u7EA7\uFF0C\u5FAA\u73AF\u6CA1\u95ED\u5408`
              );
            }
          } catch (error) {
            warnings.push(
              `\u5FAA\u73AF\u95ED\u5408\u6821\u9A8C\u6CA1\u7B97\u51FA\u6765\uFF08${String(error?.message ?? error).slice(0, 120)}\uFF09\uFF1A\u9996\u5C3E\u63A5\u4E0D\u63A5\u5F97\u4E0A\u672A\u7ECF\u9A8C\u8BC1`
            );
            loopCheck = void 0;
          }
        }
      }
      const meta = buildExportMeta({
        built,
        name,
        format,
        cellWidth: cellWidthOut,
        cellHeight: cellHeightOut,
        anchor,
        anchorWritten: pass.anchorWritten,
        fps: lastPrepare?.fps ?? 12,
        scaled,
        appliedParams: state.params ?? null
      });
      writeFileSync2(metaPath, JSON.stringify(meta, null, 2), "utf8");
      if (scaled.clamped) {
        warnings.push(
          `\u60F3\u8981 ${args.charHeightPx ?? args.targetHeight ?? "?"}px\uFF0C\u4F46\u5DE5\u5177\u7F29\u653E\u4E0A\u9650 300%\uFF0C\u5B9E\u9645\u53EA\u6709 ${scaled.achievedPx}px`
        );
      }
      let overlayPath;
      if (args.debugOverlay === true) {
        if (!measured || !decodedSheet) {
          warnings.push("debugOverlay \u53EA\u5728 png \u5BFC\u51FA\u65F6\u751F\u6548\uFF08webp \u89E3\u4E0D\u56DE\u50CF\u7D20\uFF09\uFF0C\u8FD9\u6B21\u6CA1\u51FA\u6838\u5BF9\u56FE");
        } else {
          try {
            const overlay = drawCellOverlay(decodedSheet, measured, { anchorX: anchor.anchorX, anchorY: anchor.anchorY });
            overlayPath = path3.join(debugDirOf(args.outDir), `${name}-overlay.png`);
            writeFileSync2(overlayPath, encodePng(overlay.image));
            if (measured.sampled) {
              warnings.push(`\u6838\u5BF9\u56FE\u53EA\u753B\u4E86\u62BD\u6837\u7684 ${measured.perCell.length} \u683C\uFF08\u5171 ${measured.totalCells} \u683C\uFF09`);
            }
            if (overlay.flagged.length > 0) {
              warnings.push(
                `\u6838\u5BF9\u56FE\u91CC ${overlay.flagged.length} \u683C\u8EAB\u9AD8\u504F\u79BB\u4E2D\u4F4D\u6570 >5%\uFF0C\u5DF2\u6807\u9EC4\uFF08\u7B2C ${overlay.flagged.slice(0, 5).join("\u3001")} \u683C\uFF09`
              );
            }
          } catch (error) {
            warnings.push(`\u6838\u5BF9\u56FE\u6CA1\u753B\u51FA\u6765\uFF1A${String(error?.message ?? error).slice(0, 150)}`);
            overlayPath = void 0;
          }
        }
      }
      let worst;
      if (format === "png") {
        const stats = analyzeSpritePng(buffer);
        const sampled = await worstOf(lastPrepare?.frames ?? 1, 3);
        worst = sampled.worst;
        void stats;
      }
      return {
        ok: true,
        pngPath,
        metaPath,
        sheet: { width: built.width ?? 0, height: built.height ?? 0 },
        cell: { width: scaled.cellW, height: scaled.cellH },
        scale: scaled.scale,
        achievedPx: scaled.achievedPx,
        ...scaled.auto ? {} : { charHeightPx: scaled.achievedPx },
        ...scaled.clamped ? { scaleClamped: true } : {},
        format,
        bytes: buffer.byteLength,
        ...worst ? { stats: { worst } } : {},
        ...measured ? { measured } : {},
        ...overlayPath ? { overlayPath } : {},
        ...loopCheck ? { loopCheck } : {},
        ...correction ? { correction } : {},
        reported: { meta },
        warnings
      };
    },
    async autotune(args) {
      const goal = resolveAutotuneGoal(args.goal);
      const iters = Math.max(1, Math.min(12, args.maxIters ?? 6));
      const frame = Math.max(0, args.frame ?? 0);
      const caller = args.params ?? {};
      const startParams = {
        mode: args.space?.mode?.[0] ?? "advanced",
        intensity: args.space?.intensity?.[0] ?? 60,
        softness: 60,
        despill: 70,
        greenToAlpha: 10,
        aggressive: true,
        autoPlate: false,
        ...caller,
        // 自动采色：键色错的话后面怎么调都没用（P3）。调用方显式给了 colorHex 就用它的。
        colorHex: caller.colorHex ?? (await this.probeColor({ frame })).keyColor
      };
      let params = { ...startParams };
      const trace = [];
      let lastStats;
      let startStats;
      let reachedStep;
      for (let round = 0; round < iters; round++) {
        const preview = await this.keyPreview({ ...params, frame });
        const stats2 = preview.stats;
        if (!stats2) break;
        lastStats = stats2;
        if (round === 0) startStats = stats2;
        const step = {
          round,
          params: { ...params },
          bgResidual: stats2.bgResidual,
          subjectCoverage: stats2.subjectCoverage,
          edgeGreen: stats2.edgeGreen
        };
        trace.push(step);
        if (stepReachedGoal(step, goal)) {
          reachedStep = step;
          break;
        }
        const bgOk = stats2.bgResidual <= goal.maxBgResidual;
        const covOk = stats2.subjectCoverage >= goal.minSubjectCoverage;
        const edgeOk = stats2.edgeGreen <= goal.maxEdgeGreen;
        if (!bgOk && covOk) {
          params = { ...params, intensity: Math.min(args.space?.intensity?.[1] ?? 90, (params.intensity ?? 60) + 10) };
        } else if (!bgOk && !covOk) {
          params = { ...params, softness: Math.min(100, (params.softness ?? 60) + 10) };
        }
        if (!edgeOk) {
          params = { ...params, aggressive: true, greenToAlpha: Math.min(300, (params.greenToAlpha ?? 10) + 10) };
        }
      }
      const outcome = resolveAutotune({ startParams, trace, goal, ...reachedStep ? { reachedStep } : {} });
      const stats = outcome.reachedGoal ? lastStats : startStats;
      return {
        ok: true,
        params: outcome.appliedParams,
        appliedParams: outcome.appliedParams,
        bestParams: outcome.bestParams,
        ...outcome.bestStep ? { bestStep: outcome.bestStep } : {},
        trace,
        reachedGoal: outcome.reachedGoal,
        ...outcome.warnings.length > 0 ? { warnings: outcome.warnings } : {},
        ...stats ? { stats } : {}
      };
    },
    async batch(args) {
      const items = args.items ?? [];
      const workers = Math.max(1, Math.min(4, Math.floor(args.concurrency ?? 1)));
      if (workers > 1 && items.length > 1) {
        const poolSize = Math.min(workers, items.length);
        const pools = [];
        try {
          for (let i = 0; i < poolSize; i++) {
            pools.push(createSpriteService({ ...options, idleMs }));
          }
          const buckets = pools.map(() => []);
          items.forEach((item, index) => buckets[index % pools.length].push(item));
          log("sprite_batch \u5E76\u53D1\u6267\u884C", { workers: poolSize, items: items.length });
          const settled = await Promise.all(
            pools.map(
              (pool, index) => pool.batch({ outRoot: args.outRoot, items: buckets[index], ...args.overwrite === void 0 ? {} : { overwrite: args.overwrite } })
            )
          );
          const results2 = settled.flatMap((one3) => one3.results);
          const failures2 = settled.flatMap((one3) => one3.failures);
          return { ok: failures2.length === 0, results: results2, failures: failures2 };
        } finally {
          await Promise.all(pools.map((pool) => pool.stop().catch(() => void 0)));
        }
      }
      const results = [];
      const failures = [];
      for (const item of items) {
        const name = item.name ?? item.action;
        try {
          const prepared = await this.prepare({
            videoPath: item.videoPath,
            start: item.start ?? 0,
            end: item.end ?? 4,
            fps: item.fps ?? 12
          });
          const keyColor = item.keyColor ?? (await this.probeColor({ frame: 0 })).keyColor;
          const params = {
            mode: item.mode ?? "advanced",
            colorHex: keyColor,
            intensity: item.intensity ?? 85,
            softness: 100,
            despill: 70,
            greenToAlpha: 25,
            aggressive: true,
            autoPlate: false
          };
          const applied = await this.keyApply(params);
          const measured = await this.measure({ frame: 0, overlay: true });
          const cleaned = await this.cleanup({
            maskRect: item.maskRect ?? null,
            trim: { mode: item.trimMode ?? "union" }
          });
          const span = measured.alphaBBox ? { fromY: measured.alphaBBox.y0, toY: measured.alphaBBox.y1 - 1 } : void 0;
          const exported = await this.exportSheet({
            ...typeof item.cols === "number" ? { cols: item.cols } : {},
            ...typeof item.rows === "number" ? { rows: item.rows } : {},
            ...item.targetCharHeight ? { charHeightPx: item.targetCharHeight, ...span ? { span } : {} } : {},
            // 这个 span 是 alphaBBox（包围盒口径），不是"身高上端→下端"的语义 span：
            // 标成 bbox，measured.basis 才不会谎称 semantic（P1-5）。
            ...span ? { spanBasis: "bbox" } : {},
            ...typeof item.anchorX === "number" ? { anchorX: item.anchorX } : {},
            ...typeof item.anchorY === "number" ? { anchorY: item.anchorY } : {},
            format: item.format ?? "png",
            outDir: args.outRoot,
            name,
            dirPerAction: true,
            overwrite: args.overwrite ?? true
          });
          const metaAnchor = exported.reported?.meta ?? {};
          results.push({
            action: item.action,
            name,
            ok: true,
            ...exported.pngPath ? { pngPath: exported.pngPath } : {},
            ...exported.metaPath ? { metaPath: exported.metaPath } : {},
            ...exported.cell ? { cellW: exported.cell.width, cellH: exported.cell.height } : {},
            ...typeof exported.scale === "number" ? { scale: exported.scale } : {},
            ...typeof exported.achievedPx === "number" ? { charHeightPx: exported.achievedPx } : {},
            ...typeof metaAnchor.anchorX === "number" ? { anchorX: metaAnchor.anchorX } : {},
            ...typeof metaAnchor.anchorY === "number" ? { anchorY: metaAnchor.anchorY } : {},
            ...typeof metaAnchor.anchorWritten === "boolean" ? { anchorWritten: metaAnchor.anchorWritten } : {},
            ...applied.stats || applied.worst ? { stats: { ...applied.worst ? { worst: applied.worst } : {}, ...applied.stats ? { first: applied.stats } : {} } } : {},
            ...measured.overlayPath ? { overlayPath: measured.overlayPath } : {},
            ...exported.measured ? { measured: exported.measured } : {},
            warnings: [
              ...exported.warnings,
              ...applied.warnings,
              ...cleaned.trimBox ? [] : ["\u6CA1\u6709\u7B97\u51FA\u88C1\u526A\u6846"],
              ...applied.plateApplied ? [] : [],
              ...prepared.transport === "base64" ? ["\u89C6\u9891\u8D70\u7684\u662F base64 \u901A\u9053\uFF08\u8F83\u6162\uFF09"] : []
            ]
          });
        } catch (error) {
          failures.push({ action: item.action, error: String(error?.message ?? error).slice(0, 300) });
        }
      }
      return { ok: failures.length === 0, results, failures };
    },
    async auto(args) {
      const stages = [];
      const prepared = await this.prepare({ videoPath: args.videoPath, start: 0, end: 4, fps: 12 });
      stages.push(`prepare: ${prepared.frames} \u5E27 ${prepared.width}x${prepared.height}`);
      const color = await this.probeColor({ frame: 0 });
      stages.push(`probeColor: ${color.keyColor} spread=${color.spread.toFixed(3)}`);
      const tuned = await this.autotune({ frame: 0, maxIters: 6 });
      const tunedParams = tuned.bestParams ?? tuned.appliedParams ?? tuned.params ?? { colorHex: color.keyColor };
      stages.push(
        `autotune: ${tuned.reachedGoal ? "\u8FBE\u6807" : "\u672A\u8FBE\u6807\uFF08\u6539\u7528\u641C\u7D22\u6700\u4F18\u89E3\uFF0Cwarning \u89C1\u4E0B\uFF09"}\uFF0C${tuned.trace.length} \u8F6E\uFF0C\u53C2\u6570 ${JSON.stringify(tunedParams)}`
      );
      const autotuneWarnings = Array.isArray(tuned.warnings) ? tuned.warnings : [];
      const applied = await this.keyApply({ ...tunedParams });
      stages.push(`keyApply: ${applied.frames} \u5E27\uFF0C\u7F13\u5B58 ${applied.keyedCount}`);
      const measured = await this.measure({ frame: 0, overlay: true });
      const span = { fromY: measured.alphaBBox.y0, toY: measured.alphaBBox.y1 - 1 };
      stages.push(`measure: bbox=${JSON.stringify(measured.alphaBBox)} \u9AD8=${measured.contentHeight}`);
      const cleaned = await this.cleanup({
        maskRect: args.maskRect ?? null,
        trim: { mode: args.trimMode ?? "union" }
      });
      stages.push(`cleanup: trim=${JSON.stringify(cleaned.trimBox)} mode=${cleaned.mode}`);
      const exported = await this.exportSheet({
        ...typeof args.cols === "number" ? { cols: args.cols } : {},
        ...typeof args.rows === "number" ? { rows: args.rows } : {},
        ...args.targetCharHeight ? { charHeightPx: args.targetCharHeight, span } : {},
        // span 是 alphaBBox（包围盒口径）⇒ 标 bbox；measured 才不会把它当成语义身高（P1-5）。
        spanBasis: "bbox",
        // P0-1：锚点必须由 auto 转下去，否则 meta 里 anchorWritten 永远是 false，
        // 下游只能读到默认 0.5/0（角色横向偏 20~40px）。
        ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
        ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {},
        format: args.format ?? "png",
        ...args.outDir ? { outDir: args.outDir } : {},
        name: args.name ?? path3.basename(args.videoPath).replace(/\.[^.]+$/, ""),
        dirPerAction: true,
        overwrite: true
      });
      stages.push(`export: ${exported.pngPath}\uFF08${exported.bytes} B\uFF09`);
      return {
        ...exported,
        warnings: [...exported.warnings, ...applied.warnings, ...autotuneWarnings],
        stages
      };
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = void 0;
      await recycle("\u505C\u673A");
      const server = toolServer;
      toolServer = void 0;
      if (server) await new Promise((resolve) => server.close(() => resolve()));
    }
  };
}
function metaPathCandidates(imagePath) {
  const ext = path3.extname(imagePath);
  const stem = ext === "" ? imagePath : imagePath.slice(0, imagePath.length - ext.length);
  return [`${stem}.meta.json`, `${stem}.json`];
}
function commonParentDir(paths) {
  const dirs = paths.map((one3) => path3.dirname(path3.resolve(one3)));
  if (dirs.length === 0) return process.cwd();
  const parts = dirs.map((one3) => one3.split(path3.sep));
  let common = parts[0].slice();
  for (const other of parts.slice(1)) {
    let i = 0;
    while (i < common.length && i < other.length && common[i] === other[i]) i++;
    common = common.slice(0, i);
  }
  if (common.length === 0) return dirs[0];
  const joined = common.join(path3.sep);
  return joined === "" ? dirs[0] : joined;
}

// src/sprite/guide.ts
var SPRITE_GUIDANCE = [
  "\u4F60\u6709\u300C\u5E8F\u5217\u5E27\u7CBE\u7075\u56FE\u300D\u80FD\u529B\uFF1A\u628A\u5E26\u7EFF\u5E55\u80CC\u666F\u7684\u89C6\u9891\u8F6C\u6210\u900F\u660E\u5E95\u7CBE\u7075\u56FE\uFF08\u62BD\u5E27 \u2192 \u53D6\u8272 \u2192 \u62A0\u80CC\u666F \u2192 \u53BB\u6C34\u5370/\u88C1\u526A \u2192 \u62FC\u56FE\u5BFC\u51FA\uFF09\u3002",
  "**\u505A\u8FD9\u7C7B\u6D3B\u4E4B\u524D\u5148\u52A0\u8F7D `dafeiyu-sprite` skill**\uFF1A\u5B83\u5199\u4E86\u91CF\u4EC0\u4E48\u3001\u5728\u54EA\u4E2A\u5750\u6807\u7A7A\u95F4\u91CF\u3001\u91CF\u9519\u4E86\u600E\u4E48\u81EA\u8BC1\uFF1B",
  "`references/` \u91CC\u8FD8\u6709\u5DE5\u5177\u901F\u67E5\u3001\u53C2\u6570\u5206\u6863\u8868\u3001\u75C7\u72B6\u901F\u67E5\u3001\u5750\u6807\u6362\u7B97\u3002\u52A0\u8F7D\u4E0D\u5230\u5C31\u8C03 `sprite_guide`\u3002",
  "",
  "\u4E09\u6761\u786C\u89C4\u5219\uFF1A",
  "- **\u952E\u8272\u5FC5\u987B\u5B9E\u6D4B**\uFF08\u7528 `sprite_probe_color`\uFF0C\u522B\u62FF #00FF00 \u786C\u731C\uFF09\uFF1B",
  "- **\u5148 apply \u518D export**\uFF1A`sprite_key_preview` \u4F1A\u6E05\u7A7A\u62A0\u56FE\u7F13\u5B58\uFF0Cexport \u524D\u5FC5\u987B\u91CD\u65B0 apply\uFF08\u5DE5\u5177\u4F1A\u76F4\u63A5\u62A5\u9519\u63D0\u9192\u4F60\uFF09\uFF1B",
  "- \u53C2\u6570\u5206\u4E24\u6863\uFF08classic / advanced\uFF09\uFF0C\u4F20\u4E86\u4E0D\u751F\u6548\u6863\u7684\u53C2\u6570\u4F1A\u51FA\u73B0\u5728\u8FD4\u56DE\u7684 `ignored[]` \u91CC\uFF1B",
  '- \u76EE\u6807\u5C3A\u5BF8\u7528 `sprite_scale_to` / `charHeightPx` + `span`\uFF08\u6309"\u89D2\u8272\u51C0\u9AD8"\uFF09\uFF0C\u522B\u7528 bbox \u9AD8\u786C\u51D1\u3002',
  "",
  '\u5224"\u767D\u8272"\u7528 `probe.channel:"whiteness"`\uFF08\u4F4E\u9971\u548C <25 \u4E14 luma >210\uFF09\uFF0C**\u522B\u7528 `r,g,b>200`**\u2014\u2014\u80A4\u8272\u4F1A\u5168\u90E8\u901A\u8FC7\u3002'
].join("\n");
var SPRITE_GUIDE = `# \u5E8F\u5217\u5E27\u7CBE\u7075\u56FE\uFF08\u515C\u5E95\u901F\u67E5\uFF09

> \u5B8C\u6574\u65B9\u6CD5\u8BBA\u5728 skill \`dafeiyu-sprite\`\uFF08\`SKILL.md\` + \`references/\`\uFF09\u3002\u8FD9\u4EFD\u662F\u8BFB\u4E0D\u5230\u5B83\u65F6\u7684\u515C\u5E95\u3002

## \u516D\u6B65\u539F\u8BED

1. \`sprite_prepare\` { videoPath, start=0, end=4, fps=12 } \u2192 \u5E27\u6570/\u5C3A\u5BF8
2. \`sprite_probe_color\` \u2192 \`keyColor\`\uFF08**\u5FC5\u987B\u5B9E\u6D4B\u80CC\u666F\u8272**\uFF0C\u522B\u7528 #00FF00 \u786C\u731C\uFF09
3. \`sprite_measure\` { frame, landmarks, overlay } \u2192 \`alphaBBox\` / \u6838\u5BF9\u56FE
4. \`sprite_key_apply\` { mode, colorHex, intensity \u2026 } \u2192 \u62A0\u56FE + \`stats\` + \`worst\`
5. \`sprite_cleanup\` { trim, maskRect:"auto" } \u2192 \u88C1\u526A\u6846
6. \`sprite_export\` { cols, rows, charHeightPx, span, format } \u2192 PNG/webp + meta

\u4E00\u6B21\u8DD1\u5B8C\u7528 \`sprite_auto\`\uFF1B\u591A\u6BB5\u7D20\u6750\u7528 \`sprite_batch\`\u3002

## \u4E09\u6761\u786C\u89C4\u5219

- **\u5148 apply \u518D export**\uFF1A\`sprite_key_preview\` \u4F1A\u6E05\u7A7A\u62A0\u56FE\u7F13\u5B58\uFF1B
- \u53C2\u6570\u5206 classic / advanced \u4E24\u6863\uFF0C\u4F20\u9519\u6863\u7684\u4F1A\u51FA\u73B0\u5728 \`ignored[]\`\uFF1B
- \u76EE\u6807\u5C3A\u5BF8\u7528 \`charHeightPx\` + \`span\`\uFF08\u89D2\u8272\u51C0\u9AD8\uFF09\uFF0C\u4E0D\u8981\u7528 bbox \u9AD8\u3002

## \u4E24\u4E2A\u6700\u5BB9\u6613\u8E29\u7684\u5751

- \u5224\u767D\u8272\u7528 \`probe.channel:"whiteness"\`\uFF08\u9971\u548C\u5EA6 <25 \u4E14 luma >210\uFF09\uFF1B\`r,g,b>200\` \u4F1A\u628A\u80A4\u8272\u7B97\u6210\u767D\uFF1B
- \`scan-horizontal\` / \`boundary\` \u7684 \`minRun\` **\u5FC5\u987B\u663E\u5F0F\u7ED9**\uFF0C\u5426\u5219\u4F1A\u88AB\u5446\u6BDB\u4E4B\u7C7B\u7684\u5C0F\u8272\u5757\u9A97\u8D70\u3002

## meta \u5FC5\u5E26

\`name / cols / rows / cellWidth / cellHeight / charHeightPx / scale / anchorX / anchorY / anchorYTopDown / anchorConvention / fps\`\uFF1B
\`anchorY\` \u662F y-from-bottom\uFF0C\`anchorYTopDown\` \u662F\u9876\u53E3\u5F84\uFF0C\u76F4\u63A5\u8BFB\u5B57\u6BB5\u522B\u81EA\u5DF1\u6362\u7B97\u3002
`;

// src/sprite/tools.ts
var json = (value) => JSON.stringify(value);
var fail = (error) => {
  throw new Error(String(error?.message ?? error).slice(0, 500));
};
function keyParamsOf(args) {
  const out = {};
  if (args.mode === "classic" || args.mode === "advanced") out.mode = args.mode;
  if (typeof args.colorHex === "string" && args.colorHex.trim() !== "") out.colorHex = args.colorHex.trim();
  for (const key of ["intensity", "feather", "cleanup", "softness", "despill", "greenToAlpha", "advIntensity", "advFeather"]) {
    const value = args[key];
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
  }
  for (const key of ["aggressive", "autoPlate"]) {
    if (typeof args[key] === "boolean") out[key] = args[key];
  }
  return out;
}
function ignoredKeysOf(args) {
  const known = /* @__PURE__ */ new Set([...KEY_PARAM_KEYS, "frame", "indices", "probeFrames"]);
  return Object.keys(args).filter((key) => !known.has(key));
}
function rectOf(value) {
  if (!value || typeof value !== "object") return void 0;
  const raw = value;
  const nums = [raw.x, raw.y, raw.w, raw.h];
  if (!nums.every((n) => typeof n === "number" && Number.isFinite(n))) return void 0;
  return { x: Number(raw.x), y: Number(raw.y), w: Number(raw.w), h: Number(raw.h) };
}
function rectSchema(description) {
  return {
    type: "object",
    description,
    properties: {
      x: { type: "number", description: "\u5DE6\u4E0A\u89D2 x\uFF08\u6E90\u5E27\u50CF\u7D20\uFF0C\u6574\u6570\uFF09" },
      y: { type: "number", description: "\u5DE6\u4E0A\u89D2 y\uFF08\u6E90\u5E27\u50CF\u7D20\uFF0C\u6574\u6570\uFF09" },
      w: { type: "number", description: "\u5BBD\uFF08\u50CF\u7D20\uFF0C>0\uFF09" },
      h: { type: "number", description: "\u9AD8\uFF08\u50CF\u7D20\uFF0C>0\uFF09" }
    },
    required: ["x", "y", "w", "h"]
  };
}
function sourceSchema() {
  return {
    type: "string",
    enum: [...PIXEL_SOURCES],
    description: "\u50CF\u7D20\u6765\u6E90\uFF1Akeyed\uFF08\u9ED8\u8BA4\uFF0C\u62A0\u56FE\u7ED3\u679C\uFF1B\u6CA1 keyApply \u4F1A\u62A5\u9519\uFF09\u6216 raw\uFF08\u539F\u5E27\uFF1B\u7EFF\u5E55\u7D20\u6750\u6574\u5E45\u4E0D\u900F\u660E\uFF0C\u526A\u5F71/\u6A21\u677F\u90FD\u4F1A\u88AB\u80CC\u666F\u6C61\u67D3\uFF09"
  };
}
function scaleSchema(description) {
  return {
    type: "object",
    description,
    properties: {
      min: { type: "number", description: "\u4E0B\u754C\uFF08\u9ED8\u8BA4\u6309\u5DE5\u5177\u7ED9\u7684\u9ED8\u8BA4\u503C\uFF09" },
      max: { type: "number", description: "\u4E0A\u754C" },
      step: { type: "number", description: "\u6B65\u957F" }
    }
  };
}
function scaleRangeOf(value) {
  if (!value || typeof value !== "object") return void 0;
  const raw = value;
  const out = {};
  if (typeof raw.min === "number" && Number.isFinite(raw.min)) out.min = raw.min;
  if (typeof raw.max === "number" && Number.isFinite(raw.max)) out.max = raw.max;
  if (typeof raw.step === "number" && Number.isFinite(raw.step)) out.step = raw.step;
  return Object.keys(out).length > 0 ? out : void 0;
}
function referenceSchema(description) {
  return {
    type: "object",
    description,
    properties: {
      frame: { type: "number", description: "\u5F53\u524D\u4F1A\u8BDD\u7684\u5E27\u53F7\uFF08\u9ED8\u8BA4 0\uFF09" },
      imagePath: { type: "string", description: "\u78C1\u76D8\u4E0A\u4E00\u5F20 PNG \u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF088-bit\u3001\u975E\u9694\u884C\uFF1B\u4E0A\u4E00\u6BB5\u7D20\u6750\u5BFC\u51FA\u7684\u90A3\u4E00\u5E27\uFF09" }
    }
  };
}
var PREPARE_LOOP_KEYS = ["targetFrames", "minPeriodSec", "targetMultiples", "mask"];
function prepareLoopOf(value) {
  const raw = value && typeof value === "object" ? value : {};
  const loop = {};
  if (typeof raw.targetFrames === "number" && Number.isFinite(raw.targetFrames)) loop.targetFrames = raw.targetFrames;
  if (typeof raw.minPeriodSec === "number" && Number.isFinite(raw.minPeriodSec)) loop.minPeriodSec = raw.minPeriodSec;
  if (Array.isArray(raw.targetMultiples)) {
    const multiples = raw.targetMultiples.filter((one3) => typeof one3 === "number" && Number.isFinite(one3));
    if (multiples.length > 0) loop.targetMultiples = multiples;
  }
  if (raw.mask === "body-core" || raw.mask === "none") loop.mask = raw.mask;
  const known = new Set(PREPARE_LOOP_KEYS);
  const ignored = Object.keys(raw).filter((key) => !known.has(key));
  return { loop, ignored };
}
function referenceOf(value) {
  if (!value || typeof value !== "object") return {};
  const raw = value;
  const out = {};
  if (typeof raw.frame === "number" && Number.isFinite(raw.frame)) out.frame = raw.frame;
  if (typeof raw.imagePath === "string" && raw.imagePath.trim() !== "") out.imagePath = raw.imagePath.trim();
  return out;
}
var KEY_PROPERTIES = {
  mode: { type: "string", enum: ["classic", "advanced"], description: "\u62A0\u56FE\u6863\u4F4D\uFF1Aclassic \u8D70 intensity/feather/cleanup\uFF1Badvanced \u8D70 softness/despill/aggressive/greenToAlpha/autoPlate" },
  colorHex: { type: "string", description: "\u952E\u8272 #RRGGBB\u3002**\u5FC5\u987B\u7528 sprite_probe_color \u5B9E\u6D4B\u7684\u80CC\u666F\u8272**\uFF0C\u5199 #00FF00 \u57FA\u672C\u62A0\u4E0D\u51FA\u6765" },
  intensity: { type: "number", description: "\u62A0\u8272\u529B\u5EA6 10~90\uFF08\u4E24\u6863\u90FD\u5403\uFF09" },
  feather: { type: "number", description: "alpha \u7FBD\u5316\u534A\u5F84 0~100\uFF08\u4EC5 classic\uFF09" },
  cleanup: { type: "number", description: "\u53BB\u8272\u6EA2\u51FA 0~100\uFF08\u4EC5 classic\uFF09" },
  softness: { type: "number", description: "\u8F6F\u8FB9\u5BBD\u5EA6 0~100\uFF08\u4EC5 advanced\uFF09" },
  despill: { type: "number", description: "\u53BB\u7EFF\u8FB9\u5F3A\u5EA6 0~100\uFF08\u4EC5 advanced\uFF09" },
  greenToAlpha: { type: "number", description: "\u6B8B\u7EFF\u8F6C\u900F\u660E 0~300\uFF08\u4EC5 advanced\uFF09" },
  aggressive: { type: "boolean", description: "\u4E3B\u4F53\u8F6E\u5ED3\u4E5F\u53BB\u7EFF\uFF08\u4EC5 advanced\uFF09" },
  autoPlate: { type: "boolean", description: "\u81EA\u52A8\u80CC\u666F\u677F\uFF0C**\u53EA\u5728 key_apply \u751F\u6548**\uFF0Cpreview \u770B\u4E0D\u51FA\u6765\uFF08\u4EC5 advanced\uFF09" },
  advIntensity: { type: "number", description: "advanced \u6863\u81EA\u5DF1\u7684\u5F3A\u5EA6 0~100\uFF08\u4E0D\u6539 classic \u7684 intensity\uFF09" },
  advFeather: { type: "number", description: "advanced \u6863\u81EA\u5DF1\u7684\u7FBD\u5316 0~100" }
};
function keySchema(extra = {}) {
  return { type: "object", properties: { ...KEY_PROPERTIES, ...extra } };
}
var OUT = {
  schema: { type: "string" },
  render: (_args, value) => [{ type: "text", text: String(value) }]
};
var LANDMARK_TYPES = [
  "bbox-top",
  "bbox-bottom",
  "bbox-left",
  "bbox-right",
  "point",
  "scan-vertical",
  "scan-horizontal",
  "boundary",
  "bodyTop",
  "bodyBottom"
];
function probeSchema(description) {
  return {
    type: "object",
    description,
    properties: {
      channel: {
        type: "string",
        enum: [...SCAN_CHANNELS],
        description: "\u901A\u9053\uFF1Ar/g/b/alpha \u53D6\u539F\u503C\uFF0Cluma=0.299r+0.587g+0.114b\uFF0Cblue-minus-red=b-r\uFF0Csaturation=max-min\uFF0Cwhiteness=\u4F4E\u9971\u548C(<25)\u4E14 luma>210 \u624D\u7B97\u767D\uFF08\u591F\u767D\u8FD4\u56DE luma\uFF0C\u5426\u5219 0\uFF1B\u5224\u767D\u8272\u522B\u7528 r,g,b>200\uFF0C\u80A4\u8272\u4F1A\u6F0F\uFF09"
      },
      op: { type: "string", enum: [...SCAN_OPS], description: "\u6BD4\u8F83\u65B9\u5F0F" },
      value: { type: "number", description: "\u9608\u503C\uFF08\u901A\u9053\u53D6\u503C\u4E0E\u5B83\u6BD4\u8F83\uFF09" },
      minRun: { type: "number", description: "\u8FDE\u7EED\u547D\u4E2D\u591A\u5C11\u884C\u624D\u7B97\u6570\uFF0C\u9ED8\u8BA4 1" }
    },
    required: ["channel", "op", "value"]
  };
}
function buildTools(service, options) {
  return [
    {
      name: "sprite_prepare",
      description: "\u5E8F\u5217\u5E27\u7B2C\u4E00\u6B65\uFF1A\u5BFC\u5165\u89C6\u9891\u5E76\u62BD\u5E27\u3002\u8FD4\u56DE {frames,width,height,transport}\u3002transport=http \u8868\u793A\u89C6\u9891\u8D70\u672C\u5730\u76F4\u4F20\uFF08\u5FEB\uFF09\uFF1Bbase64 \u662F\u515C\u5E95\u901A\u9053\uFF08\u6162 20 \u79D2\u5DE6\u53F3\uFF09\u3002**\u5FAA\u73AF\u52A8\u4F5C**\uFF08\u8DD1/\u8D70/\u5F85\u673A/\u547C\u5438/\u6F02\u6D6E\u2014\u2014\u4F1A\u4E00\u76F4\u5FAA\u73AF\u64AD\u7684\uFF09\u52A0 `loop:{}`\uFF1A\u5185\u90E8\u4F1A\u5148\u6309 fps \u9884\u91C7\u6837\u6D4B\u51FA\u771F\u5B9E\u5468\u671F\uFF0C\u518D\u6309\u65B0\u91C7\u6837\u7387\u91CD\u65B0\u7CBE\u786E\u62BD T \u5E27\uFF0C\u8FD4\u56DE\u91CC\u591A\u7ED9 {fps,periodSec,loopClosed,loop}\uFF08\u4E00\u6B21\u6027\u52A8\u4F5C\u522B\u4F20\uFF0C\u4F1A\u88AB\u622A\u6210\u534A\u622A\uFF09\u3002\u4E0D\u4F20 loop \u65F6\u884C\u4E3A\u4E0E\u4EE5\u524D\u5B8C\u5168\u4E00\u6837\u3002",
      parameters: {
        type: "object",
        properties: {
          videoPath: { type: "string", description: "\u89C6\u9891\u6587\u4EF6\u7EDD\u5BF9\u8DEF\u5F84\uFF08mp4/webm/mov\uFF0C\u2264200MB\uFF09" },
          start: { type: "number", description: "\u8D77\u59CB\u79D2\uFF0C\u9ED8\u8BA4 0" },
          end: { type: "number", description: "\u7ED3\u675F\u79D2\uFF0C\u9ED8\u8BA4 4" },
          fps: { type: "number", description: "\u62BD\u5E27\u5E27\u7387\uFF0C\u9ED8\u8BA4 12\uFF08loop \u6A21\u5F0F\u4E0B\u662F**\u9884\u91C7\u6837**\u5E27\u7387\uFF0C\u81F3\u5C11\u8981 10\u3001\u4E14\u533A\u95F4 \u22652 \u79D2\uFF09" },
          loop: {
            type: "object",
            description: '\u5FAA\u73AF\u95ED\u5408\uFF08\u53EF\u9009\u5F00\u5173\uFF09\uFF1A\u4F20\u4E86\u5C31\u8FDB"\u9884\u91C7\u6837 \u2192 \u81EA\u76F8\u5173\u6D4B\u5468\u671F \u2192 \u6309\u5468\u671F\u91CD\u91C7 T \u5E27"\u6D41\u7A0B\u3002\u5468\u671F\u5224\u4E0D\u6E05\uFF08\u66F2\u7EBF\u5E73\u7F13\uFF09\u65F6\u4F1A**\u62A5\u9519\u800C\u4E0D\u662F\u786C\u622A**\uFF0C\u8BF4\u660E\u8FD9\u6BB5\u52A8\u753B\u8BE5\u6309\u4E00\u6B21\u6027\u52A8\u4F5C\u5904\u7406\u3002',
            properties: {
              targetFrames: { type: "number", description: "\u4EA4\u4ED8\u5E27\u6570\uFF08\u9ED8\u8BA4\u4ECE targetMultiples \u91CC\u6311\uFF0C\u901A\u5E38 24 \u6216 48\uFF09" },
              minPeriodSec: { type: "number", description: "\u6700\u77ED\u5468\u671F\uFF08\u79D2\uFF0C\u9ED8\u8BA4 2\uFF09\u3002\u52A8\u4F5C\u4E00\u4E2A\u5FAA\u73AF\u4E0D\u5230 2 \u79D2\u5C31\u8C03\u5C0F\uFF0C\u5426\u5219\u626B\u4E0D\u5230\u771F\u5468\u671F" },
              targetMultiples: { type: "array", items: { type: "number" }, description: "\u5019\u9009\u4EA4\u4ED8\u5E27\u6570\uFF0C\u9ED8\u8BA4 [24,48]" },
              mask: {
                type: "string",
                enum: [...LOOP_MASK_MODES],
                description: "\u5468\u671F\u626B\u63CF\u7684\u63A9\u819C\u53E3\u5F84\uFF1Abody-core\uFF08\u9ED8\u8BA4\uFF09= \u7B2C 0 \u5E27\u6700\u5927\u8FDE\u901A\u57DF + 1px \u8150\u8680\uFF1Bnone = \u6574\u5E45\uFF08\u7EFF\u5E55\u7D20\u6750\u522B\u7528\uFF09"
              }
            }
          }
        },
        required: ["videoPath"]
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        const videoPath = typeof args.videoPath === "string" ? args.videoPath : "";
        if (videoPath === "") return fail("\u9700\u8981 videoPath\uFF08\u89C6\u9891\u7EDD\u5BF9\u8DEF\u5F84\uFF09");
        const looped = args.loop !== void 0 ? prepareLoopOf(args.loop) : void 0;
        try {
          const result = await service.prepare({
            videoPath,
            ...typeof args.start === "number" ? { start: args.start } : {},
            ...typeof args.end === "number" ? { end: args.end } : {},
            ...typeof args.fps === "number" ? { fps: args.fps } : {},
            ...looped ? { loop: looped.loop } : {}
          });
          return json(looped && looped.ignored.length > 0 ? { ...result, ignoredLoop: looped.ignored } : result);
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_loop_scan",
      description: '\u626B**\u5F53\u524D\u4F1A\u8BDD\u5DF2\u62BD\u597D\u7684\u5E27**\u7684\u5FAA\u73AF\u5468\u671F\uFF08\u81EA\u76F8\u5173\uFF1Ascore(L)=\u5E73\u5747\u5E27\u5DEE(i,i+L)\uFF09\uFF0C\u53EA\u7ED9\u5EFA\u8BAE\u3001**\u4E0D\u6539\u4F1A\u8BDD\u72B6\u6001**\uFF08\u4E0D\u6539 fps\u3001\u4E0D\u6539\u5E27\u3001\u4E0D\u6539\u951A\u70B9\uFF09\u3002\u8FD4\u56DE {periodFrames,periodSec,suggestedFps,targetFrames,scoreCurve,closureScore,confidence,suggestedAction,warnings}\u3002\u524D\u7F6E\uFF1A\u4F1A\u8BDD fps \u226510 \u4E14\u5E27\u6570 \u226524\uFF08\u4E0D\u591F\u4F1A\u76F4\u63A5\u62A5\u4E2D\u6587\u9519\uFF0C\u8BA9\u4F60\u5148 sprite_prepare \u5230 12fps\uFF09\u3002\u7B97\u6CD5\u53E3\u5F84\uFF1A\u63A9\u819C\u53EA\u7528**\u7B2C 0 \u5E27\u90A3\u5F20** body-core\uFF08\u9010\u5E27\u5404\u7B97\u4F1A\u8BA9\u8FB9\u754C\u53D8\u5316\u5192\u5145\u52A8\u4F5C\u5DEE\u5F02\uFF09\uFF1B\u81EA\u76F8\u5173\u5148\u5728 1/4 \u964D\u91C7\u6837\u4E0A\u626B\uFF08\u5168\u5206\u8FA8\u7387 48 \u5E27\xD719 \u5019\u9009 \u224816 \u4EBF\u6B21\uFF0C\u4F1A\u5361\u6B7B\uFF09\uFF0C\u53EA\u5728\u6700\u4F18 L \u4E0A\u56DE\u5168\u5206\u8FA8\u7387\u590D\u6838 L\xB11\u3002closureScore = \u672B\u5E27\u4E0E\u9996\u5E27\u4E4B\u5DEE \xF7 \u76F8\u90BB\u5E27\u5E73\u5747\u5DEE\uFF1A\u22480 \u8BF4\u660E\u8FD8\u6709\u91CD\u590D\u5E27\u3001\u660E\u663E >1 \u8BF4\u660E\u6CA1\u95ED\u5408\u3002**confidence=low \u65F6**\uFF1A\u8FD4\u56DE\u91CC\u4F1A\u6709 `suggestedAction:"treat-as-one-shot"`\uFF0C\u5E76\u4E14 `warnings[0]` \u5C31\u662F"\u5EFA\u8BAE\u6309\u4E00\u6B21\u6027\u52A8\u4F5C\u5904\u7406\uFF08\u522B\u505A\u5FAA\u73AF\u95ED\u5408\uFF09"\u2014\u2014\u76F4\u63A5\u7167\u5B83\u529E\uFF0C\u522B\u53EA\u7FFB reason\u3002**\u53EA\u5BF9\u5FAA\u73AF\u52A8\u4F5C\u8C03\u5B83**\uFF1B\u8981\u771F\u6309\u5468\u671F\u91CD\u91C7\uFF0C\u7528 sprite_prepare({loop})\u3002',
      parameters: {
        type: "object",
        properties: {
          preFps: { type: "number", description: "\u9884\u91C7\u6837\u5E27\u7387\uFF08\u9ED8\u8BA4\u53D6\u4F1A\u8BDD\u5F53\u524D fps\uFF09\uFF1A\u53EA\u7528\u4E8E\u56DE\u663E/\u5BF9\u8D26\uFF0C\u5468\u671F\u6362\u7B97\u4E00\u5F8B\u7528\u4F1A\u8BDD\u5B9E\u9645\u5E27\u7387" },
          minPeriodSec: {
            type: "number",
            description: "\u6700\u77ED\u5468\u671F\uFF08\u79D2\uFF0C\u9ED8\u8BA4 2\uFF09\u3002\u4F4E\u4E8E\u5B83\uFF08\xD7 fps\uFF09\u7684\u5019\u9009\u4E0D\u626B\u2014\u2014\u52A8\u4F5C\u5468\u671F\u66F4\u77ED\u5C31\u8C03\u5C0F\uFF0C\u5426\u5219\u626B\u5230\u7684\u53EA\u4F1A\u662F\u566A\u58F0"
          },
          targetMultiples: {
            type: "array",
            items: { type: "number" },
            description: '\u5019\u9009\u4EA4\u4ED8\u5E27\u6570\uFF08\u9ED8\u8BA4 [24,48]\uFF09\uFF1A\u6311"\u65B0\u91C7\u6837\u7387\u79BB\u9884\u91C7\u6837\u7387\u6700\u8FD1"\u7684\u90A3\u4E2A\uFF0C\u907F\u514D\u63D2\u503C\u51D1\u5E27'
          },
          mask: {
            type: "string",
            enum: [...LOOP_MASK_MODES],
            description: "\u63A9\u819C\u53E3\u5F84\uFF1Abody-core\uFF08\u9ED8\u8BA4\uFF0C\u7B2C 0 \u5E27\u6700\u5927\u8FDE\u901A\u57DF + 1px \u8150\u8680\uFF09\u6216 none\uFF08\u6574\u5E45\u90FD\u7B97\uFF0C\u7EFF\u5E55\u566A\u58F0\u4F1A\u538B\u5BF9\u6BD4\u5EA6\uFF09"
          }
        }
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        try {
          return json(
            await service.loopScan({
              ...typeof args.preFps === "number" ? { preFps: args.preFps } : {},
              ...typeof args.minPeriodSec === "number" ? { minPeriodSec: args.minPeriodSec } : {},
              ...Array.isArray(args.targetMultiples) ? { targetMultiples: args.targetMultiples.filter((one3) => typeof one3 === "number") } : {},
              ...args.mask === "body-core" || args.mask === "none" ? { mask: args.mask } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_probe_color",
      description: "\u4ECE\u5E27\u7684\u56DB\u8FB9\u5E26\u81EA\u52A8\u91C7\u6837\u80CC\u666F\u8272\uFF0C\u8FD4\u56DE {keyColor,spread,samples,rejected}\u3002spread \u8D8A\u5C0F\u8BF4\u660E\u80CC\u666F\u8D8A\u5747\u5300\uFF08<0.05 \u53EF\u7528\uFF09\uFF1B\u88AB\u4E3B\u4F53\u538B\u4F4F\u3001\u5224\u4E0D\u51C6\u7684\u8FB9\u4F1A\u8FDB rejected\u3002**\u62A0\u56FE\u524D\u5148\u8C03\u5B83\u3002**",
      parameters: {
        type: "object",
        properties: {
          frame: { type: "number", description: "\u7528\u7B2C\u51E0\u5E27\u91C7\u6837\uFF0C\u9ED8\u8BA4 0" },
          bandPx: { type: "number", description: "\u8FB9\u6846\u5E26\u5BBD\u5EA6\uFF08\u50CF\u7D20\uFF09\uFF0C\u9ED8\u8BA4\u6309\u77ED\u8FB9 3% \u81EA\u52A8\u53D6" }
        }
      },
      output: OUT,
      timeoutMs: 6e4,
      async execute(args) {
        try {
          return json(
            await service.probeColor({
              ...typeof args.frame === "number" ? { frame: args.frame } : {},
              ...typeof args.bandPx === "number" ? { bandPx: args.bandPx } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_key_preview",
      description: "\u6309\u53C2\u6570\u62A0**\u4E00\u5E27**\u5E76\u8FD4\u56DE\u91CF\u5316\u6307\u6807\uFF08bgResidual/subjectCoverage/edgeGreen/alphaHistogram\uFF09\uFF0C\u79D2\u7EA7\uFF0C\u7528\u6765\u8FED\u4EE3\u53C2\u6570\u3002\u26A0\uFE0F \u5B83\u4F1A\u6E05\u7A7A\u62A0\u56FE\u7F13\u5B58\uFF1A\u4E4B\u540E\u8981\u5BFC\u51FA\u5FC5\u987B\u91CD\u65B0 sprite_key_apply\u3002autoPlate \u5728\u9884\u89C8\u91CC\u4E0D\u751F\u6548\uFF08\u53EA\u5728 apply \u751F\u6548\uFF09\u3002",
      parameters: keySchema({ frame: { type: "number", description: "\u7B2C\u51E0\u5E27\uFF0C\u9ED8\u8BA4 0" } }),
      output: OUT,
      timeoutMs: 12e4,
      async execute(args) {
        try {
          const result = await service.keyPreview({
            ...keyParamsOf(args),
            ...typeof args.frame === "number" ? { frame: args.frame } : {}
          });
          return json({ ...result, ignored: ignoredKeysOf(args) });
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_key_apply",
      description: "\u628A\u53C2\u6570\u5E94\u7528\u5230**\u5168\u90E8\u5E27**\uFF08\u542B\u81EA\u52A8\u80CC\u666F\u677F\uFF09\uFF0C\u5B8C\u6210\u540E\u56DE {frames,keyedCount,stats,worst,appliedParams,warnings}\u3002\u6162\uFF0C30~90 \u79D2\u3002worst \u662F\u62BD\u6837\u5E27\u91CC\u6700\u5DEE\u7684\u4E00\u5E27\u2014\u2014\u7B2C 0 \u5E27\u5E72\u51C0\u4E0D\u4EE3\u8868\u6574\u6BB5\u5E72\u51C0\u3002warnings \u91CC\u51FA\u73B0\u300C\u753B\u9762\u8FB9\u7F18\u6709\u4E3B\u4F53/\u9053\u5177\u538B\u8FB9\u300D= \u8FB9\u6846\u5E26\uFF08\u77ED\u8FB9 2%\uFF09\u4E0D\u900F\u660E > 5%\uFF1A\u591A\u534A\u662F\u624B/\u7279\u6548\u88AB\u62A0\u6210\u4E86\u4E3B\u4F53\uFF0C\u8FD9\u79CD\u5E27\u7684 bbox \u4F1A\u6491\u5230\u753B\u6846\uFF0C\u5148\u770B\u6838\u5BF9\u56FE\u518D\u5F80\u4E0B\u8D70\u3002",
      parameters: keySchema(),
      output: OUT,
      timeoutMs: 6e5,
      async execute(args) {
        try {
          const result = await service.keyApply(keyParamsOf(args));
          return json({ ...result, ignored: ignoredKeysOf(args) });
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_measure",
      description: '\u91CF\u8FD9\u5F20\uFF08\u6216\u5168\u90E8\uFF09\u5E27\u7684\u5185\u5BB9\u8FB9\u754C\uFF1AalphaBBox / contentHeight / perFrameSpread / \u53EF\u9009 landmarks\uFF0C\u5E76\u51FA\u4E00\u5F20\u6838\u5BF9\u56FE\uFF08overlayPath\uFF09\u3002frame:"all" \u80FD\u7ED9\u6BCF\u5E27 topY/soleY \u7684\u6781\u503C\u5206\u5E03\u2014\u2014\u7528\u5B83\u533A\u5206"\u771F\u5185\u5BB9"\u548C"\u67D0\u5E27\u7684\u6B8B\u7559"\u3002\u5750\u6807\u4E00\u5F8B\u300C\u5E27\u539F\u59CB\u50CF\u7D20\u3001\u5DE6\u4E0A\u539F\u70B9\u3001\u53F3\u4E0B\u5F00\u533A\u95F4\u300D\u3002\u540C\u65F6\u91CF\u4E86 bodyTop + bodyBottom \u65F6\u4F1A\u5728 warnings \u91CC\u62A5\u300C\u7591\u4F3C\u88AB\u906E\u6321/\u5F62\u53D8\u300D\uFF08\u5404\u5217 py \u6781\u5DEE > \u5E27\u9AD8 10% \u6216\u7F6E\u4FE1\u5EA6 < 0.6\uFF09\u3002',
      parameters: {
        type: "object",
        properties: {
          frame: { type: "number", description: "\u7B2C\u51E0\u5E27\uFF0C\u9ED8\u8BA4 0" },
          all: { type: "boolean", description: 'true = \u7EDF\u8BA1\u5168\u90E8\u5E27\uFF08\u7ED9 perFrameSpread\uFF0C\u7528\u6765\u53D1\u73B0"\u67D0\u5E27\u6709\u6B8B\u7559"\uFF09' },
          alphaThreshold: { type: "number", description: "alpha \u9608\u503C\uFF0C\u9ED8\u8BA4 32" },
          overlay: { type: "boolean", description: "\u662F\u5426\u8F93\u51FA\u6838\u5BF9\u56FE\uFF0C\u9ED8\u8BA4 true" },
          source: { type: "string", enum: ["keyed", "raw"], description: "\u91CF\u62A0\u56FE\u7ED3\u679C\uFF08\u9ED8\u8BA4 keyed\uFF09\u8FD8\u662F\u539F\u59CB\u5E27\uFF08raw\uFF09" },
          landmarks: {
            type: "array",
            description: "\u8981\u91CF\u7684\u57FA\u51C6\u70B9\uFF1B\u4E0D\u4F20\u5C31\u53EA\u7ED9\u51E0\u4F55\u7EDF\u8BA1\u3002\u91CF\u989C\u8272\u4EA4\u754C\uFF08\u4E0D\u9760 alpha\uFF09\uFF1Ascan-horizontal = \u6CBF\u5217\u626B\u7B2C\u4E00\u4E2A\u8FDE\u7EED\u6EE1\u8DB3 probe \u7684 run\uFF08\u7ED9 columns \u5C31\u591A\u5217\u6295\u7968\uFF0C\u5355\u5217\u4F1A\u88AB\u5446\u6BDB/\u624B/\u7279\u6548\u9A97\u51E0\u5341 px\uFF09\uFF1Bboundary = \u300Ca \u6BB5\u7ED3\u675F\u3001\u7D27\u63A5 b \u6BB5\u300D\u7684\u4EA4\u754C\u884C\uFF08\u8FD4\u56DE\u7684 py \u662F b \u6BB5\u7B2C\u4E00\u884C\uFF09\uFF1BbodyTop = \u8EAB\u9AD8\u4E0A\u7AEF\uFF08\u591A\u5217\u626B\u63CF + \u53D6 min\uFF09\uFF1BbodyBottom = \u8EAB\u9AD8\u4E0B\u7AEF\uFF08\u4E2D\u592E\u5E26\u884C\u626B\u63CF\uFF0C\u4ECE\u4E0B\u5F80\u4E0A\u627E\uFF09\u3002\u6761\u4EF6\u5168\u7531\u4F60\u7ED9\uFF08channel/op/value\uFF09\uFF0C\u626B\u4E0D\u5230\u6216\u8D8A\u754C\u56DE found:false + reason\uFF0C\u4E0D\u4F1A\u8BA9\u6574\u6B21 measure \u5931\u8D25\u3002\u540C\u65F6\u91CF\u51FA bodyTop \u4E0E bodyBottom \u65F6\u4F1A\u505A\u4EA4\u53C9\u6821\u9A8C\uFF0C\u53EF\u7591\u5C31\u56DE warnings\uFF08\u7591\u4F3C\u88AB\u906E\u6321/\u5F62\u53D8\uFF09\u3002",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                type: { type: "string", enum: [...LANDMARK_TYPES] },
                x: { type: "number", description: "\u5355\u5217\u626B\u63CF\u7684\u5217\u53F7\uFF08\u4E0E columns \u4E92\u65A5\uFF1B\u53EA\u7ED9 x \u5C31\u662F\u8001\u7684\u5355\u5217\u884C\u4E3A\uFF09" },
                y: { type: "number" },
                columns: {
                  description: '\u591A\u5217\u626B\u63CF\u8981\u626B\u54EA\u51E0\u5217\uFF08\u4E0E x \u4E92\u65A5\uFF0C\u4E24\u4E2A\u90FD\u7ED9\u4F1A\u62A5\u9519\uFF09\uFF1A\u50CF\u7D20\u6570\u7EC4 [200,260,320,380]\uFF1B\u6216\u5B57\u7B26\u4E32 "0.30..0.70 step 0.05"\u2014\u2014\u5B57\u7B26\u4E32\u91CC a/b/step \u4E09\u4E2A\u6570\u662F**\u5E27\u5BBD\u7684\u6BD4\u4F8B**\uFF08\u5185\u90E8 \xD7 \u5E27\u5BBD\u53D6\u6574\uFF09\uFF0C\u4E0D\u662F\u50CF\u7D20\uFF1B\u6700\u591A 200 \u5217\u3002bodyTop \u7528\u5B83\uFF0CbodyBottom \u4E0D\u7528\u3002',
                  oneOf: [{ type: "string" }, { type: "array", items: { type: "number" } }]
                },
                aggregate: {
                  type: "string",
                  enum: [...SCAN_AGGREGATES],
                  description: "\u591A\u5217\u6295\u7968\u65B9\u5F0F\uFF08\u9ED8\u8BA4 median\uFF1BbodyTop \u9ED8\u8BA4 min\uFF09\u3002\u53EA\u7528\u547D\u4E2D\u7684\u5217\uFF1Bmode \u5E73\u7968\u53D6\u6700\u5C0F\u7684 py\u3002\u547D\u4E2D\u5217\u6570 < 50% \u76F4\u63A5 found:false + reason\uFF0CperColumn \u91CC\u80FD\u770B\u5230\u54EA\u51E0\u5217\u6302\u4E86\u3002"
                },
                minRun: { type: "number", description: "bodyTop\uFF1A\u8FDE\u7EED\u547D\u4E2D\u591A\u5C11\u884C\u624D\u7B97\u6570\uFF08\u8986\u76D6 probe.minRun\uFF09" },
                band: {
                  type: "object",
                  description: "bodyBottom\uFF1A\u884C\u626B\u63CF\u7684\u4E2D\u592E\u7AD6\u5E26\uFF08\u90FD\u662F\u5E27\u5BBD\u6BD4\u4F8B\uFF0CcenterFrac \u9ED8\u8BA4 0.5\u3001widthFrac \u9ED8\u8BA4 0.4\uFF09",
                  properties: {
                    centerFrac: { type: "number" },
                    widthFrac: { type: "number" }
                  }
                },
                minRunPx: {
                  type: "number",
                  description: "bodyBottom\uFF1A\u8BE5\u884C\u4E0A\u8FDE\u7EED\u6EE1\u8DB3\u6761\u4EF6\u7684**\u50CF\u7D20\u6570**\u4E0B\u9650\uFF08\u9ED8\u8BA4 1\uFF0C\u5B9E\u9645\u7528\u5FC5\u987B\u7ED9\uFF0C\u5426\u5219\u6563\u843D\u9634\u5F71\u4E5F\u80FD\u6EE1\u8DB3\uFF09"
                },
                fromY: { type: "number", description: "\u626B\u63CF\u8D77\u70B9\u884C\uFF08\u542B\uFF09\uFF0C\u9ED8\u8BA4 0" },
                toY: { type: "number", description: "\u626B\u63CF\u7EC8\u70B9\u884C\uFF08\u542B\uFF09\uFF0C\u9ED8\u8BA4 \u5E27\u9AD8 - 1" },
                alphaThreshold: { type: "number" },
                probe: probeSchema("\u626B\u63CF\u6761\u4EF6\uFF08\u901A\u9053 + \u6BD4\u8F83 + \u9608\u503C + \u53EF\u9009 minRun \u8FDE\u7EED\u957F\u5EA6\uFF09"),
                a: probeSchema("boundary \u4E0A\u65B9\u90A3\u4E00\u6BB5\uFF08A\uFF09\u7684\u6761\u4EF6"),
                b: probeSchema("boundary \u4E0B\u65B9\u90A3\u4E00\u6BB5\uFF08B\uFF09\u7684\u6761\u4EF6")
              },
              required: ["id", "type"]
            }
          }
        }
      },
      output: OUT,
      timeoutMs: 3e5,
      async execute(args) {
        try {
          return json(
            await service.measure({
              frame: args.all === true ? "all" : typeof args.frame === "number" ? args.frame : 0,
              ...typeof args.alphaThreshold === "number" ? { alphaThreshold: args.alphaThreshold } : {},
              ...Array.isArray(args.landmarks) ? { landmarks: args.landmarks } : {},
              ...typeof args.overlay === "boolean" ? { overlay: args.overlay } : {},
              ...args.source === "keyed" || args.source === "raw" ? { source: args.source } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_scale_to",
      description: '\u6309**\u76EE\u6807\u7269\u7406\u91CF**\u53CD\u63A8\u7F29\u653E\uFF0C\u56DE {scale,wantedScale,clamped,sourcePx,achievedPx,cellW,cellH}\u3002charHeightPx + span\uFF08\u4E24\u4E2A\u57FA\u51C6\u884C\uFF09\u662F\u63A8\u8350\u7528\u6CD5\uFF1BtargetCellHeight \u662F\u65E7\u7684"\u6574\u683C\u9AD8"\u8BED\u4E49\uFF1B\u90FD\u4E0D\u7ED9\u5C31\u6309\u9996\u5E27 bbox \u9AD8\u3002\u7F29\u653E\u4E0A\u9650 300%\uFF0C\u8D85\u4E86 clamped=true \u5E76\u5728 achievedPx \u91CC\u7ED9\u771F\u5B9E\u503C\u3002',
      parameters: {
        type: "object",
        properties: {
          charHeightPx: { type: "number", description: "\u76EE\u6807\uFF1A\u89D2\u8272/\u5185\u5BB9\u51C0\u9AD8\uFF08\u50CF\u7D20\uFF09" },
          targetCellHeight: { type: "number", description: "\u76EE\u6807\uFF1A\u6574\u683C\u9AD8\uFF08\u65E7\u8BED\u4E49\uFF09" },
          span: {
            type: "object",
            description: "\u53C2\u4E0E\u8BA1\u7B97\u7684\u4E24\u4E2A\u57FA\u51C6\u884C\uFF08\u5E27\u50CF\u7D20\uFF0C\u542B\u7AEF\u70B9\uFF09",
            properties: { fromY: { type: "number" }, toY: { type: "number" } }
          }
        }
      },
      output: OUT,
      timeoutMs: 12e4,
      async execute(args) {
        try {
          const span = args.span && typeof args.span === "object" && typeof args.span.fromY === "number" && typeof args.span.toY === "number" ? {
            fromY: Number(args.span.fromY),
            toY: Number(args.span.toY)
          } : void 0;
          return json(
            await service.scaleTo({
              ...typeof args.charHeightPx === "number" ? { charHeightPx: args.charHeightPx } : {},
              ...typeof args.targetCellHeight === "number" ? { targetCellHeight: args.targetCellHeight } : {},
              ...span ? { span } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_get_anchor",
      description: "\u8BFB\u5F53\u524D\u951A\u70B9\uFF1A{anchorX,anchorY,convention,pixels,frameWidth,frameHeight}\u3002convention \u56FA\u5B9A y-from-bottom\uFF080=\u5E27\u5E95\uFF09\uFF1B\u4E3B\u6D41\u8FD0\u884C\u65F6\u5E38\u7528 y-from-top\uFF0C\u4E24\u8005\u662F 1-y \u7684\u5173\u7CFB\u3002",
      parameters: { type: "object", properties: {} },
      output: OUT,
      timeoutMs: 6e4,
      async execute() {
        try {
          return json(await service.getAnchor());
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_set_anchor",
      description: '\u6309**\u50CF\u7D20**\u8BBE\u951A\u70B9\uFF1A{x,y,convention?}\u3002\u26A0\uFE0F \u50CF\u7D20\u7A7A\u95F4\u662F**\u6700\u7EC8\u683C\u5B50**\uFF08\u88C1\u526A+\u6700\u5C0F\u5316+\u7F29\u653E\u4E4B\u540E\uFF09\uFF0C\u4E0D\u662F\u539F\u5E27\u2014\u2014\u4F20\u539F\u5E27\u5750\u6807\u4F1A\u88AB\u5939\u5230\u8FB9\u754C\u3002y \u9ED8\u8BA4\u4ECE\u683C\u5E95\u5F80\u4E0A\u91CF\uFF08y-from-bottom\uFF09\uFF1Bconvention:"y-from-top" \u65F6\u6309\u4ECE\u9876\u5F80\u4E0B\u89E3\u91CA\u3002\u8BBE\u7F6E\u540E get_anchor \u80FD\u8BFB\u56DE\u540C\u4E00\u7EC4\u503C\uFF08\u95ED\u73AF\uFF09\u3002',
      parameters: {
        type: "object",
        properties: {
          x: { type: "number", description: "\u951A\u70B9 x\uFF08\u5E27\u50CF\u7D20\uFF09" },
          y: { type: "number", description: "\u951A\u70B9 y\uFF08\u5E27\u50CF\u7D20\uFF1B\u53E3\u5F84\u7531 convention \u51B3\u5B9A\uFF09" },
          convention: { type: "string", enum: ["y-from-bottom", "y-from-top"], description: "\u9ED8\u8BA4 y-from-bottom" }
        }
      },
      output: OUT,
      timeoutMs: 6e4,
      async execute(args) {
        try {
          return json(
            await service.setAnchorPx({
              ...typeof args.x === "number" ? { x: args.x } : {},
              ...typeof args.y === "number" ? { y: args.y } : {},
              ...args.convention === "y-from-bottom" || args.convention === "y-from-top" ? { convention: args.convention } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_cleanup",
      description: '\u53BB\u6C34\u5370\uFF08maskRect \u53EF\u9009\u77E9\u5F62\u6216 "auto" \u81EA\u52A8\u8BC6\u522B\uFF09+ \u88C1\u526A\uFF08trim \u7B56\u7565\u53EF\u9009\uFF09\u3002maskRect:"auto" \u65F6\u5148\u5728\u56DB\u89D2\u4E25\u683C\u5224\u636E\u91CC\u627E\u89D2\u6807\uFF0C\u5224\u4E0D\u51FA\u9AD8\u7F6E\u4FE1\u4F1A\u81EA\u52A8\u9000\u5230\u56DB\u89D2 40~120px \u515C\u5E95\u626B\u63CF\uFF1B\u5168\u90E8\u5019\u9009\uFF08\u542B\u7F6E\u4FE1\u5EA6\u3001\u547D\u4E2D/\u672A\u9009\u539F\u56E0\uFF09\u90FD\u5728 watermarkCandidates \u91CC\u6309\u7F6E\u4FE1\u5EA6\u964D\u5E8F\u7ED9\u51FA\u3002trim.mode:"union" \u662F 48 \u5E27\u5E76\u96C6\uFF08\u9632\u622A\u80A2\uFF0C\u4F46\u6F02\u6D6E\u7269\u4F1A\u6491\u5927\u683C\u5B50\uFF09\uFF1B"first-frame" \u53EA\u6309\u9996\u5E27+pad\uFF08\u683C\u5B50\u7A33\uFF09\u3002\u8FD4\u56DE\u91CC\u56DE\u663E pad / alphaThreshold / unionFrames\uFF0C\u65B9\u4FBF\u5BF9\u8D26\uFF08\u5DEE 1~2px \u65F6\u5148\u770B\u8FD9\u91CC\uFF09\u3002',
      parameters: {
        type: "object",
        properties: {
          maskAuto: { type: "boolean", description: "true = \u81EA\u52A8\u8BC6\u522B\u6C34\u5370\u533A\u57DF\u518D\u906E" },
          maskRect: {
            type: "object",
            description: "\u53BB\u6C34\u5370\u77E9\u5F62 {x,y,w,h}\uFF08\u7701\u7565=\u4E0D\u906E\uFF09",
            properties: { x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" } }
          },
          maskMode: {
            type: "string",
            enum: ["auto", "corner"],
            description: "\u81EA\u52A8\u8BC6\u522B\u7684\u7B56\u7565\uFF08\u9ED8\u8BA4 auto\uFF09\uFF1Aauto = \u4E25\u683C\u5224\u636E\u4F18\u5148\u3001\u5224\u4E0D\u51FA\u9AD8\u7F6E\u4FE1\u624D\u56DB\u89D2\u515C\u5E95\uFF1Bcorner = \u8DF3\u8FC7\u4E25\u683C\u5224\u636E\u76F4\u63A5\u56DB\u89D2\u626B\u63CF\uFF08\u515C\u5E95\u5019\u9009\u7F6E\u4FE1\u5EA6\u504F\u4F4E\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4 maskRect \u6CA1\u5403\u6389\u89D2\u8272\uFF09"
          },
          trim: {
            type: "object",
            properties: {
              mode: { type: "string", enum: ["union", "first-frame"], description: "\u9ED8\u8BA4 union" },
              pad: {
                type: "object",
                properties: { top: { type: "number" }, bottom: { type: "number" }, left: { type: "number" }, right: { type: "number" } }
              },
              alphaThreshold: { type: "number" }
            }
          }
        }
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        try {
          const mask = args.maskAuto === true ? "auto" : rectOf(args.maskRect) ?? null;
          const trimArg = args.trim ?? {};
          const padRaw = trimArg.pad ?? {};
          return json(
            await service.cleanup({
              maskRect: mask,
              ...args.maskMode === "auto" || args.maskMode === "corner" ? { maskMode: args.maskMode } : {},
              trim: {
                ...trimArg.mode === "first-frame" || trimArg.mode === "union" ? { mode: trimArg.mode } : {},
                pad: {
                  ...typeof padRaw.top === "number" ? { top: padRaw.top } : {},
                  ...typeof padRaw.bottom === "number" ? { bottom: padRaw.bottom } : {},
                  ...typeof padRaw.left === "number" ? { left: padRaw.left } : {},
                  ...typeof padRaw.right === "number" ? { right: padRaw.right } : {}
                },
                ...typeof trimArg.alphaThreshold === "number" ? { alphaThreshold: trimArg.alphaThreshold } : {}
              }
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_export",
      description: '\u62FC\u6210\u7CBE\u7075\u56FE\u5E76\u5BFC\u51FA\uFF08PNG \u6216 webp\uFF09+ meta.json\u3002**\u5BFC\u51FA\u524D\u5FC5\u987B\u6709\u62A0\u56FE\u7F13\u5B58**\uFF1A\u5982\u679C\u521A\u8DD1\u8FC7 preview \u6216\u6539\u8FC7\u53C2\u6570\uFF0C\u5B83\u4F1A\u76F4\u63A5\u62A5\u9519\u8BA9\u4F60\u5148 apply\uFF08\u4EE5\u524D\u8FD9\u91CC\u4F1A\u9759\u9ED8\u62FC\u539F\u5E27\uFF0C\u4EA4\u51FA\u7EFF\u5E95\u56FE\uFF09\u3002\u547D\u540D\u9ED8\u8BA4 <name>_<cols>x<rows>.<format>\uFF0CdirPerAction \u65F6\u653E\u8FDB <outDir>/<name>/\u3002\u8FD4\u56DE\u91CC `measured` \u662F**\u6210\u54C1\u5B9E\u6D4B**\uFF08\u89E3\u81EA\u5DF1\u5BFC\u51FA\u7684 PNG \u2192 \u6309\u683C\u5207 \u2192 \u91CF\u8EAB\u9AD8 \u2192 \u53D6\u4E2D\u4F4D\u6570\uFF09\uFF1AcharHeightPx\uFF08\u672C\u6B21\u91C7\u7528\u7684\u57FA\u51C6\uFF09/ bboxHeight\uFF08alpha \u5305\u56F4\u76D2\u53E3\u5F84\uFF09/ semanticHeight\uFF08\u8EAB\u9AD8\u4E0A\u7AEF\u2192\u4E0B\u7AEF\uFF0C\u7ED9\u7684 span \u6216\u731C\u51FA\u6765\u7684\uFF09/ basis\uFF08semantic | guessed | bbox\uFF09/ headTopY/soleY/cellWidth/cellHeight/perCell/min/max/source:"sheet-rgba"\uFF0C\u683C\u5B50\u6570 >48 \u65F6\u53EA\u7B49\u95F4\u9694\u62BD 12 \u683C\u5E76\u7ED9 sampled:true\u3002**\u5224\u6210\u54C1\u5BF9\u4E0D\u5BF9\u770B measured\uFF0C\u522B\u770B achievedPx**\u2014\u2014achievedPx \u53EA\u662F"\u4F60\u7ED9\u7684 span/\u6574\u683C\u9AD8\u88AB\u7F29\u5230\u4E86\u591A\u5C11"\u7684\u53C2\u6570\u56DE\u663E\u3002\u7ED9\u4E86 charHeightPx \u65F6\u9ED8\u8BA4\u8DD1**\u4E00\u6B21**\u6536\u655B\u95ED\u73AF\uFF1A\u91CF\u5B8C\u53D1\u73B0\u4E0E\u76EE\u6807\u5DEE\u8D85\u8FC7\u5BB9\u5DEE\uFF08\u76F8\u5BF9 1% / \u7EDD\u5BF9 2px\uFF09\u5C31\u6309 \u76EE\u6807/\u5B9E\u6D4B \u4FEE\u6B63\u4E00\u6B21\u7F29\u653E\u3001**\u91CD\u5BFC\u4E00\u6B21**\uFF08\u53EA\u4E00\u6B21\u3001\u4E0D\u5FAA\u73AF\uFF1B\u8017\u65F6\u7EA6\u7FFB\u500D\uFF09\uFF0C\u56DE\u6267\u5728 correction {passes,basis,before,after,target}\uFF1B\u7B2C\u4E8C\u6B21\u4ECD\u4E0D\u51C6\u53EA\u5199 warning\u3001\u4E0D\u518D\u91CD\u5BFC\u3002correction:false \u53EF\u5173\uFF08\u5173\u6389\u65F6\u884C\u4E3A\u4E0E\u4EE5\u524D\u5B8C\u5168\u4E00\u81F4\u3001\u8FD4\u56DE\u91CC\u6CA1\u6709 correction\uFF09\u3002**anchorX/anchorY \u5EFA\u8BAE\u6BCF\u6B21\u90FD\u4F20**\uFF080~1\uFF0CanchorY \u662F y-from-bottom\uFF0C0=\u683C\u5E95\uFF09\uFF1A\u4E0D\u4F20\u65F6 meta \u7684 anchorWritten \u662F false\uFF08\u4E0B\u6E38\u5E38\u8BFB\u5230\u9ED8\u8BA4 0.5/0\uFF0C\u89D2\u8272\u6A2A\u5411\u504F 20~40px\uFF09\uFF0C\u5E76\u4F1A\u6709\u4E00\u6761\u544A\u8B66\u3002debugOverlay:true \u518D\u51FA\u4E00\u5F20 <outDir>/_debug/<name>-overlay.png\uFF08\u54C1\u7EA2=\u5B9E\u6D4B\u5934\u9876\u3001\u9752=\u5B9E\u6D4B\u811A\u5E95\u3001\u767D\u5341\u5B57=\u951A\u70B9\uFF1B\u8EAB\u9AD8\u504F\u79BB\u4E2D\u4F4D\u6570 >5% \u7684\u683C\u6574\u683C\u6807\u9EC4\uFF09\uFF0C\u8DEF\u5F84\u5728 overlayPath\u3002`loop:true`\uFF08\u6216\u672C\u6B21\u4F1A\u8BDD\u662F sprite_prepare({loop}) \u91C7\u7684\uFF09\u65F6\u989D\u5916\u7ED9 loopCheck {firstLastDiff,adjacentDiff,ok}\uFF1A\u7528**\u5DF2\u89E3\u597D\u7684\u56FE\u96C6\u683C\u5B50**\u6BD4\u9996\u5C3E\uFF0C\u4E0D\u989D\u5916\u89E3\u7801\uFF1Bok = |\u9996\u5C3E\u5DEE\u2212\u76F8\u90BB\u5E27\u5DEE|/\u76F8\u90BB\u5E27\u5DEE < 0.5\uFF0C\u4E0D ok \u65F6\u8FDB warnings\u3002\u4E00\u6B21\u6027\u52A8\u4F5C\u522B\u4F20 loop\u3002',
      parameters: {
        type: "object",
        properties: {
          cols: { type: "number", description: "\u5217\u6570\uFF0C\u9ED8\u8BA4 8" },
          rows: { type: "number", description: "\u884C\u6570\uFF0C\u9ED8\u8BA4 6" },
          targetHeight: { type: "number", description: '\u65E7\u7684"\u6574\u683C\u76EE\u6807\u9AD8"\uFF08\u50CF\u7D20\uFF09' },
          charHeightPx: { type: "number", description: "\u63A8\u8350\uFF1A\u89D2\u8272/\u5185\u5BB9\u51C0\u9AD8\uFF08\u50CF\u7D20\uFF09\uFF0C\u914D span \u4F7F\u7528" },
          span: {
            type: "object",
            description: "\u4E24\u4E2A\u57FA\u51C6\u884C\uFF08\u5E27\u50CF\u7D20\uFF09\uFF1B\u6765\u81EA sprite_measure \u7684 alphaBBox",
            properties: { fromY: { type: "number" }, toY: { type: "number" } }
          },
          anchorX: { type: "number", description: "\u951A\u70B9 x\uFF080~1\uFF0C\u6309**\u8F93\u51FA\u683C**\u5BBD\u6BD4\u4F8B\uFF09\uFF1B\u4F20\u4E86 meta \u91CC anchorWritten=true" },
          anchorY: { type: "number", description: "\u951A\u70B9 y\uFF080~1\uFF0C**y-from-bottom**\uFF0C0=\u683C\u5E95\uFF09\uFF1B\u4F20\u4E86 meta \u91CC anchorWritten=true" },
          correction: {
            type: "boolean",
            description: "\u9ED8\u8BA4 true = \u7ED9\u4E86 charHeightPx \u5C31\u91CF\u5B8C\u518D\u6821\u6B63**\u4E00\u6B21**\uFF08\u504F\u8D85\u8FC7 1%/2px \u65F6\u91CD\u5BFC\u4E00\u6B21\uFF0C\u8017\u65F6\u7EA6\u7FFB\u500D\uFF09\uFF1Bfalse = \u4E0D\u91CD\u5BFC\uFF08\u884C\u4E3A\u4E0E\u4EE5\u524D\u5B8C\u5168\u4E00\u81F4\uFF0C\u8FD4\u56DE\u91CC\u4E5F\u6CA1\u6709 correction\uFF09"
          },
          outDir: { type: "string", description: "\u8F93\u51FA\u76EE\u5F55\uFF08\u9ED8\u8BA4 storages/.../sprite-out\uFF09" },
          fileName: { type: "string", description: "\u56FE\u7247\u6587\u4EF6\u540D\uFF08\u542B\u6269\u5C55\u540D\uFF09" },
          metaName: { type: "string", description: "meta \u6587\u4EF6\u540D" },
          dirPerAction: { type: "boolean", description: "true \u2192 \u653E\u8FDB <outDir>/<name>/" },
          overwrite: { type: "boolean", description: "false \u65F6\u76EE\u6807\u5DF2\u5B58\u5728\u5C31\u62A5\u9519\uFF08\u9ED8\u8BA4 true\uFF09" },
          format: { type: "string", enum: ["png", "webp"], description: "\u9ED8\u8BA4 png\uFF1Bwebp \u4F53\u79EF\u5C0F\u5F97\u591A\uFF0C\u4F46 webp \u89E3\u4E0D\u56DE\u50CF\u7D20 \u2192 \u6CA1\u6709 measured/overlay" },
          quality: { type: "number", description: "webp \u8D28\u91CF 0~1\uFF0C\u9ED8\u8BA4 0.9" },
          name: { type: "string", description: "\u52A8\u4F5C\u540D\uFF08\u7528\u4E8E\u9ED8\u8BA4\u6587\u4EF6\u540D\u4E0E\u5B50\u76EE\u5F55\uFF09" },
          debugOverlay: {
            type: "boolean",
            description: "true = \u989D\u5916\u51FA\u4E00\u5F20\u6838\u5BF9\u56FE <outDir>/_debug/<name>-overlay.png\uFF08\u53EA\u5728 png \u5BFC\u51FA\u65F6\u751F\u6548\uFF09\uFF1B\u9010\u683C\u753B\u50CF\u91CF\u5934\u9876/\u811A\u5E95\u6A2A\u7EBF\u4E0E\u951A\u70B9\u5341\u5B57\uFF0C\u5F02\u5E38\u683C\u6807\u9EC4\uFF1B\u8DEF\u5F84\u56DE\u5728 overlayPath"
          },
          loop: {
            type: "boolean",
            description: "true = \u8FD9\u662F\u5FAA\u73AF\u52A8\u4F5C\uFF0C\u5BFC\u51FA\u65F6\u7B97 loopCheck\uFF08\u9996\u5C3E\u5DEE vs \u76F8\u90BB\u5E27\u5DEE\uFF0Cpng \u624D\u6709\u6548\uFF09\u5E76\u68C0\u67E5\u95ED\u5408\u5EA6\uFF1Bsprite_prepare({loop}) \u91C7\u8FC7\u7684\u4F1A\u8BDD\u4F1A\u81EA\u52A8\u5E26\u3002\u4E00\u6B21\u6027\u52A8\u4F5C\u522B\u4F20"
          }
        }
      },
      output: OUT,
      timeoutMs: 6e5,
      async execute(args) {
        try {
          const span = args.span && typeof args.span === "object" && typeof args.span.fromY === "number" && typeof args.span.toY === "number" ? {
            fromY: Number(args.span.fromY),
            toY: Number(args.span.toY)
          } : void 0;
          return json(
            await service.exportSheet({
              ...typeof args.cols === "number" ? { cols: args.cols } : {},
              ...typeof args.rows === "number" ? { rows: args.rows } : {},
              ...typeof args.targetHeight === "number" ? { targetHeight: args.targetHeight } : {},
              ...typeof args.charHeightPx === "number" ? { charHeightPx: args.charHeightPx } : {},
              ...span ? { span } : {},
              ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
              ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {},
              ...typeof args.outDir === "string" ? { outDir: args.outDir } : {},
              ...typeof args.fileName === "string" ? { fileName: args.fileName } : {},
              ...typeof args.metaName === "string" ? { metaName: args.metaName } : {},
              ...typeof args.dirPerAction === "boolean" ? { dirPerAction: args.dirPerAction } : {},
              ...typeof args.overwrite === "boolean" ? { overwrite: args.overwrite } : {},
              ...args.format === "png" || args.format === "webp" ? { format: args.format } : {},
              ...typeof args.quality === "number" ? { quality: args.quality } : {},
              ...typeof args.name === "string" ? { name: args.name } : {},
              ...typeof args.debugOverlay === "boolean" ? { debugOverlay: args.debugOverlay } : {},
              ...typeof args.loop === "boolean" ? { loop: args.loop } : {},
              ...typeof args.correction === "boolean" ? { correction: args.correction } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_autotune",
      description: '\u81EA\u52A8\u8C03\u53C2\uFF1A\u5148\u81EA\u52A8\u91C7\u8272\uFF0C\u7136\u540E\u6309\u6307\u6807\u8FED\u4EE3\uFF08bgResidual/subjectCoverage/edgeGreen\uFF09\uFF0C\u8FD4\u56DE {params,appliedParams,bestParams,bestStep,trace,reachedGoal,warnings}\u3002\u7701\u6389\u4F60"\u8BFB stats \u6539\u53C2\u6570\u8BD5\u4E09\u8F6E"\u3002\u26A0\uFE0F \u5B83\u5185\u90E8\u7528 preview\uFF08\u4F1A\u6E05\u7F13\u5B58\uFF09\uFF0C\u8C03\u5B8C\u8981 sprite_key_apply\u3002**P1-3 \u53E3\u5F84**\uFF1A`params` \u662F\u8D77\u70B9\uFF08\u4F60\u624B\u8C03\u597D\u7684\u90A3\u5957\u53EF\u4EE5\u4F20\u8FDB\u6765\uFF09\uFF1B**\u672A\u8FBE\u6807\u65F6 appliedParams \u5C31\u662F\u4F60\u7ED9\u7684\u8FD9\u5957**\uFF0C\u4E0D\u4F1A\u88AB\u641C\u7D22\u8FC7\u7A0B\u91CC\u7684\u52A3\u89E3\u8986\u76D6\uFF0C\u5E76\u4E14\u4E00\u5B9A\u5E26\u4E00\u6761 warning\uFF1B\u641C\u7D22\u5230\u7684\u6700\u4F18\u89E3\u5728 `bestParams`\uFF0C\u8981\u548C appliedParams \u6BD4\u8FC7\u518D\u7528\u3002\u8FBE\u6210\u76EE\u6807\u65F6 appliedParams = bestParams = \u8FBE\u6807\u90A3\u4E00\u8F6E\u3002',
      parameters: {
        type: "object",
        properties: {
          goal: {
            type: "object",
            properties: {
              maxBgResidual: { type: "number", description: "\u9ED8\u8BA4 0.005\uFF08\u8BC4\u5BA1 B9\uFF09" },
              minSubjectCoverage: { type: "number", description: "\u9ED8\u8BA4 0.6\uFF08\u4EBA\u7269\u662F\u9542\u7A7A\u5F62\u72B6\uFF0C0.98 \u4F1A\u8BA9\u5B8C\u7F8E\u53C2\u6570\u5224\u672A\u8FBE\u6807\uFF09" },
              maxEdgeGreen: { type: "number", description: "\u9ED8\u8BA4 0.02" }
            }
          },
          params: {
            type: "object",
            description: "\u8D77\u70B9\u53C2\u6570 = \u4F60\u624B\u8C03\u597D\u7684\u90A3\u5957\uFF08\u53EF\u9009\uFF0C\u7F3A\u7684\u9879\u8865\u9ED8\u8BA4\u503C\uFF09\u3002\u672A\u8FBE\u6807\u65F6**\u539F\u6837\u4FDD\u7559**\u5E76\u4F5C\u4E3A appliedParams \u8FD4\u56DE\uFF1B\u5B57\u6BB5\u4E0E sprite_key_apply \u4E00\u81F4\uFF08mode/colorHex/intensity/softness/despill/greenToAlpha/aggressive/autoPlate/advIntensity/advFeather\uFF09\u3002`colorHex` \u4E0D\u7ED9\u5C31\u7528\u81EA\u52A8\u91C7\u8272\u3002\u4E0D\u8BA4\u8BC6\u7684\u952E\u4F1A\u8FDB ignoredParams\u3002",
            properties: {
              mode: { type: "string", enum: ["classic", "advanced"] },
              colorHex: { type: "string", description: "\u952E\u8272 #RRGGBB\uFF1B\u4E0D\u7ED9\u5C31\u81EA\u52A8\u91C7\u8272" },
              intensity: { type: "number", description: "\u62A0\u8272\u529B\u5EA6 10~90\uFF08\u4E24\u6863\u90FD\u5403\uFF09" },
              softness: { type: "number", description: "\u8F6F\u8FB9\u5BBD\u5EA6 0~100\uFF08\u4EC5 advanced\uFF09" },
              despill: { type: "number", description: "\u53BB\u7EFF\u8FB9\u5F3A\u5EA6 0~100\uFF08\u4EC5 advanced\uFF09" },
              greenToAlpha: { type: "number", description: "\u6B8B\u7EFF\u8F6C\u900F\u660E 0~300\uFF08\u4EC5 advanced\uFF09" },
              aggressive: { type: "boolean", description: "\u4E3B\u4F53\u8F6E\u5ED3\u4E5F\u53BB\u7EFF\uFF08\u4EC5 advanced\uFF09" },
              autoPlate: { type: "boolean", description: "\u81EA\u52A8\u80CC\u666F\u677F\uFF08\u53EA\u5728 key_apply \u751F\u6548\uFF09" },
              feather: { type: "number", description: "\u7FBD\u5316 0~100\uFF08\u4EC5 classic\uFF09" },
              cleanup: { type: "number", description: "\u53BB\u8272\u6EA2\u51FA 0~100\uFF08\u4EC5 classic\uFF09" },
              advIntensity: { type: "number", description: "advanced \u6863\u81EA\u5DF1\u7684\u5F3A\u5EA6 0~100" },
              advFeather: { type: "number", description: "advanced \u6863\u81EA\u5DF1\u7684\u7FBD\u5316 0~100" }
            }
          },
          space: {
            type: "object",
            properties: {
              intensity: { type: "array", items: { type: "number" }, description: "[\u4E0B\u754C, \u4E0A\u754C]" },
              mode: { type: "array", items: { type: "string" }, description: "\u53EF\u9009\u6863\u4F4D\u5217\u8868" }
            }
          },
          maxIters: { type: "number", description: "\u9ED8\u8BA4 6\uFF0C\u4E0A\u9650 12" },
          frame: { type: "number", description: "\u7528\u54EA\u4E00\u5E27\u8FED\u4EE3\uFF0C\u9ED8\u8BA4 0" }
        }
      },
      output: OUT,
      timeoutMs: 3e5,
      async execute(args) {
        try {
          const goalRaw = args.goal ?? {};
          const spaceRaw = args.space ?? {};
          const paramsRaw = args.params ?? {};
          const intensity = Array.isArray(spaceRaw.intensity) && spaceRaw.intensity.length === 2 ? [Number(spaceRaw.intensity[0]), Number(spaceRaw.intensity[1])] : void 0;
          const params = keyParamsOf(paramsRaw);
          const ignoredParams = Object.keys(paramsRaw).filter((key) => !KEY_PARAM_KEYS.includes(key));
          const result = await service.autotune({
            goal: {
              ...typeof goalRaw.maxBgResidual === "number" ? { maxBgResidual: goalRaw.maxBgResidual } : {},
              ...typeof goalRaw.minSubjectCoverage === "number" ? { minSubjectCoverage: goalRaw.minSubjectCoverage } : {},
              ...typeof goalRaw.maxEdgeGreen === "number" ? { maxEdgeGreen: goalRaw.maxEdgeGreen } : {}
            },
            ...Object.keys(params).length > 0 ? { params } : {},
            ...intensity ? { space: { intensity } } : {},
            ...typeof args.maxIters === "number" ? { maxIters: args.maxIters } : {},
            ...typeof args.frame === "number" ? { frame: args.frame } : {}
          });
          return json(ignoredParams.length > 0 ? { ...result, ignoredParams } : result);
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_batch",
      description: "\u6279\u91CF\uFF1A\u4E00\u4E2A items \u6570\u7EC4\u8DD1\u5B8C\u6574\u7BA1\u7EBF\uFF08prepare\u2192\u91C7\u8272\u2192measure\u2192apply\u2192cleanup\u2192export\uFF09\uFF0C\u5355\u6761\u5931\u8D25\u4E0D\u5F71\u54CD\u5176\u4ED6\u6761\u3002\u6BCF\u6761\u5360\u4E00\u4E2A\u5B50\u76EE\u5F55 <outRoot>/<name>/\u3002\u5F53\u524D\u4E32\u884C\u6267\u884C\uFF08\u5E76\u53D1\u9700\u8981\u4F1A\u8BDD\u9694\u79BB\uFF09\u3002**\u6BCF\u6761\u90FD\u8981\u4F20 anchorX/anchorY**\uFF080~1\uFF0CanchorY \u662F y-from-bottom\uFF09\uFF1A\u4E0D\u4F20\u5C31\u53EA\u6709 anchorWritten:false \u7684\u544A\u8B66\uFF0Cmeta \u91CC\u843D\u7684\u662F\u9875\u9762\u5F53\u524D\u951A\u70B9\uFF08\u4E0B\u6E38\u5E38\u8BFB\u5230\u9ED8\u8BA4 0.5/0\uFF0C\u89D2\u8272\u6A2A\u5411\u504F 20~40px\uFF09\u3002\u7ED9\u4E86 targetCharHeight \u65F6\u6BCF\u6761\u90FD\u4F1A\u8DD1\u4E00\u6B21\u6536\u655B\u95ED\u73AF\uFF08\u91CF\u5B8C\u504F\u4E86\u5C31\u6309 \u76EE\u6807/\u5B9E\u6D4B \u518D\u5BFC\u4E00\u6B21\uFF0C**\u6700\u591A\u4E00\u6B21**\uFF0C\u90A3\u4E00\u6761\u7684\u8017\u65F6\u7EA6\u7FFB\u500D\uFF09\uFF1B\u4E0D\u60F3\u95ED\u73AF\u5C31\u5728\u5355\u6761\u91CC\u770B measured \u81EA\u5DF1\u51B3\u5B9A\u3002",
      parameters: {
        type: "object",
        properties: {
          outRoot: { type: "string", description: "\u8F93\u51FA\u6839\u76EE\u5F55" },
          concurrency: { type: "number", description: "\u9884\u7559\uFF1A>1 \u76EE\u524D\u4ECD\u6309\u4E32\u884C\u8DD1\u5E76\u7ED9 warning" },
          overwrite: { type: "boolean", description: "\u9ED8\u8BA4 true" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                videoPath: { type: "string" },
                action: { type: "string", description: "\u52A8\u4F5C id\uFF0C\u5982 idle / sneak_eat" },
                name: { type: "string", description: "\u4EA7\u7269\u540D\uFF0C\u9ED8\u8BA4\u7528 action" },
                start: { type: "number" },
                end: { type: "number" },
                fps: { type: "number" },
                keyColor: { type: "string", description: "\u4E0D\u7ED9\u5C31\u81EA\u52A8\u91C7\u8272" },
                intensity: { type: "number" },
                mode: { type: "string", enum: ["classic", "advanced"] },
                maskAuto: { type: "boolean", description: "true = \u81EA\u52A8\u53BB\u6C34\u5370" },
                targetCharHeight: { type: "number" },
                trimMode: { type: "string", enum: ["union", "first-frame"] },
                cols: { type: "number" },
                rows: { type: "number" },
                format: { type: "string", enum: ["png", "webp"] },
                anchorX: { type: "number", description: "\u951A\u70B9 x\uFF080~1\uFF0C\u6309\u8F93\u51FA\u683C\u5BBD\uFF09\u3002\u4E0D\u4F20 meta \u91CC\u5C31\u6CA1\u6709\u8FD9\u6B21\u8BBE\u7684\u951A\u70B9" },
                anchorY: { type: "number", description: "\u951A\u70B9 y\uFF080~1\uFF0C**y-from-bottom**\uFF0C0=\u683C\u5E95\uFF09" }
              },
              required: ["videoPath", "action"]
            }
          }
        },
        required: ["outRoot", "items"]
      },
      output: OUT,
      timeoutMs: 18e5,
      async execute(args) {
        try {
          const items = Array.isArray(args.items) ? args.items : [];
          if (items.length === 0) return fail("items \u4E0D\u80FD\u4E3A\u7A7A");
          const outRoot = typeof args.outRoot === "string" ? args.outRoot : "";
          if (outRoot === "") return fail("\u9700\u8981 outRoot\uFF08\u8F93\u51FA\u6839\u76EE\u5F55\uFF09");
          return json(
            await service.batch({
              outRoot,
              items: items.map((row) => {
                const item = row;
                return {
                  videoPath: String(item.videoPath ?? ""),
                  action: String(item.action ?? ""),
                  ...typeof item.name === "string" ? { name: item.name } : {},
                  ...typeof item.start === "number" ? { start: item.start } : {},
                  ...typeof item.end === "number" ? { end: item.end } : {},
                  ...typeof item.fps === "number" ? { fps: item.fps } : {},
                  ...typeof item.keyColor === "string" ? { keyColor: item.keyColor } : {},
                  ...typeof item.intensity === "number" ? { intensity: item.intensity } : {},
                  ...item.mode === "classic" || item.mode === "advanced" ? { mode: item.mode } : {},
                  ...item.maskAuto === true ? { maskRect: "auto" } : {},
                  ...typeof item.targetCharHeight === "number" ? { targetCharHeight: item.targetCharHeight } : {},
                  ...item.trimMode === "union" || item.trimMode === "first-frame" ? { trimMode: item.trimMode } : {},
                  ...typeof item.cols === "number" ? { cols: item.cols } : {},
                  ...typeof item.rows === "number" ? { rows: item.rows } : {},
                  ...item.format === "png" || item.format === "webp" ? { format: item.format } : {},
                  ...typeof item.anchorX === "number" ? { anchorX: item.anchorX } : {},
                  ...typeof item.anchorY === "number" ? { anchorY: item.anchorY } : {}
                };
              }),
              ...typeof args.concurrency === "number" ? { concurrency: args.concurrency } : {},
              ...typeof args.overwrite === "boolean" ? { overwrite: args.overwrite } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_auto",
      description: "\u4E00\u6BB5\u7D20\u6750\u7684\u4E00\u6761\u9F99\uFF1Aprepare \u2192 \u81EA\u52A8\u91C7\u8272 \u2192 measure \u2192 autotune \u2192 apply \u2192 cleanup \u2192 export\u3002\u8FD4\u56DE\u548C sprite_export \u4E00\u6837\u7684\u5B57\u6BB5\uFF0C\u5916\u52A0 stages\uFF08\u6BCF\u6B65\u4E00\u53E5\u8BDD\uFF0C\u51FA\u95EE\u9898\u65F6\u5148\u770B\u5B83\uFF09\u3002**\u4F20 anchorX/anchorY**\uFF080~1\uFF0CanchorY \u662F y-from-bottom\uFF09\uFF1A\u4E0D\u4F20\u5C31\u4E00\u5B9A\u4F1A\u6709\u4E00\u6761 anchorWritten:false \u7684\u544A\u8B66\uFF0Cmeta \u91CC\u843D\u7684\u662F\u9875\u9762\u5F53\u524D\u951A\u70B9\uFF08\u4E0B\u6E38\u5E38\u8BFB\u5230\u9ED8\u8BA4 0.5/0\uFF0C\u89D2\u8272\u6A2A\u5411\u504F 20~40px\uFF09\u3002\u7ED9\u4E86 targetCharHeight \u65F6\u4F1A\u8DD1\u4E00\u6B21\u6536\u655B\u95ED\u73AF\uFF1A\u91CF\u5B8C\u6210\u54C1\u53D1\u73B0\u4E0E\u76EE\u6807\u5DEE\u8D85\u8FC7\u5BB9\u5DEE\uFF08\u76F8\u5BF9 1% / \u7EDD\u5BF9 2px\uFF09\u5C31\u6309 \u76EE\u6807/\u5B9E\u6D4B \u4FEE\u6B63\u4E00\u6B21\u7F29\u653E\u3001**\u91CD\u5BFC\u4E00\u6B21**\uFF08\u53EA\u4E00\u6B21\u3001\u4E0D\u5FAA\u73AF\uFF1B\u90A3\u4E00\u6761\u8017\u65F6\u7EA6\u7FFB\u500D\uFF09\uFF0C\u56DE\u6267\u5728 correction {passes,basis,before,after,target} \u91CC\uFF1B\u7B2C\u4E8C\u6B21\u4ECD\u4E0D\u51C6\u53EA\u5199 warning\u3001\u4E0D\u518D\u91CD\u5BFC\u3002",
      parameters: {
        type: "object",
        properties: {
          videoPath: { type: "string" },
          name: { type: "string", description: "\u4EA7\u7269\u540D\uFF0C\u9ED8\u8BA4\u7528\u6587\u4EF6\u540D" },
          outDir: { type: "string" },
          targetCharHeight: { type: "number", description: "\u89D2\u8272/\u5185\u5BB9\u51C0\u9AD8\uFF08\u50CF\u7D20\uFF09\uFF1B\u4F1A\u89E6\u53D1\u4E00\u6B21\u6536\u655B\u95ED\u73AF" },
          cols: { type: "number" },
          rows: { type: "number" },
          format: { type: "string", enum: ["png", "webp"] },
          trimMode: { type: "string", enum: ["union", "first-frame"] },
          maskAuto: { type: "boolean", description: "true = \u81EA\u52A8\u53BB\u6C34\u5370" },
          anchorX: { type: "number", description: "\u951A\u70B9 x\uFF080~1\uFF0C\u6309\u8F93\u51FA\u683C\u5BBD\uFF09\uFF1B\u5199\u4E86 meta \u91CC anchorWritten=true" },
          anchorY: { type: "number", description: "\u951A\u70B9 y\uFF080~1\uFF0C**y-from-bottom**\uFF0C0=\u683C\u5E95\uFF09\uFF1B\u5199\u4E86 meta \u91CC anchorWritten=true" }
        },
        required: ["videoPath"]
      },
      output: OUT,
      timeoutMs: 9e5,
      async execute(args) {
        try {
          const videoPath = typeof args.videoPath === "string" ? args.videoPath : "";
          if (videoPath === "") return fail("\u9700\u8981 videoPath");
          return json(
            await service.auto({
              videoPath,
              ...typeof args.name === "string" ? { name: args.name } : {},
              ...typeof args.outDir === "string" ? { outDir: args.outDir } : {},
              ...typeof args.targetCharHeight === "number" ? { targetCharHeight: args.targetCharHeight } : {},
              ...typeof args.cols === "number" ? { cols: args.cols } : {},
              ...typeof args.rows === "number" ? { rows: args.rows } : {},
              ...args.format === "png" || args.format === "webp" ? { format: args.format } : {},
              ...args.trimMode === "union" || args.trimMode === "first-frame" ? { trimMode: args.trimMode } : {},
              ...args.maskAuto === true ? { maskRect: "auto" } : {},
              ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
              ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_match",
      description: '\u6A21\u677F\u5339\u914D\uFF1A\u5728\u67D0\u4E00\u5E27\u91CC\u627E templateRect \u90A3\u5757\u56FE\u6848\u3002NCC \u5F52\u4E00\u5316\u4E92\u76F8\u5173\uFF08\u5BF9\u4EAE\u5EA6\u7EBF\u6027\u53D8\u5316\u514D\u75AB\uFF09\uFF0C1/4 \u2192 1/2 \u2192 1 \u4E09\u7EA7\u91D1\u5B57\u5854\u7C97\u641C + \u539F\u5206\u8FA8\u7387 \xB12px \u7CBE\u4FEE\uFF0C\u6240\u4EE5\u6574\u5E45\u641C\u7D22\u4E5F\u53EA\u6709\u767E\u6BEB\u79D2\u7EA7\u3002\u5750\u6807\u4E00\u5F8B\u662F**\u6E90\u5E27\u50CF\u7D20**\uFF08space:"frame"\uFF0C\u5DE6\u4E0A\u539F\u70B9\u3001\u53F3\u4E0B\u5F00\u533A\u95F4\uFF09\uFF0C\u4E0D\u662F\u88C1\u526A\u6846/\u683C\u5B50\u5750\u6807\uFF1BtemplateRect \u5C5E\u4E8E templateFrame \u7684\u7A7A\u95F4\uFF0C\u8FD4\u56DE\u7684 x/y \u5C5E\u4E8E inFrame \u7684\u7A7A\u95F4\u3002\u8FD4\u56DE {found,x,y,score,space:"frame"}\uFF1A\u540C\u4E00\u4F4D\u7F6E\u81EA\u5339\u914D score\u22481.000\uFF08\u8FD9\u662F\u5224\u516C\u5F0F/\u65B9\u5411\u5BF9\u4E0D\u5BF9\u7684\u786C\u81EA\u68C0\uFF09\uFF1B\u4F4E\u4E8E minScore\uFF08\u9ED8\u8BA4 0.85\uFF09\u65F6 found:false\uFF0C\u4F46\u4ECD\u56DE\u4F20\u6700\u9AD8\u5206\u7684\u4F4D\u7F6E\u4E0E\u5206\u503C\u3002\u6A21\u677F\u662F\u7EAF\u8272\uFF08\u65B9\u5DEE 0\uFF09\u65F6 NCC \u65E0\u5B9A\u4E49\uFF0C\u4F1A\u8FD4\u56DE found:false + reason\u2014\u2014\u6362\u4E00\u5757\u6709\u7EB9\u7406\u7684\u533A\u57DF\uFF08\u7EBD\u6263\u3001\u5FBD\u7AE0\u3001\u773C\u775B\uFF09\u3002source=keyed\uFF08\u9ED8\u8BA4\uFF09\u7528\u62A0\u56FE\u7ED3\u679C\uFF1Braw \u662F\u539F\u5E27\uFF0C\u7EFF\u5E55\u6CA1\u62A0\u65F6\u6574\u5E45\u4E0D\u900F\u660E\uFF0C\u522B\u62FF\u5B83\u627E\u56FE\u6848\u3002',
      parameters: {
        type: "object",
        properties: {
          templateFrame: { type: "number", description: "\u6A21\u677F\u53D6\u81EA\u54EA\u4E00\u5E27\uFF0C\u9ED8\u8BA4\u540C inFrame\uFF08\u518D\u7F3A\u7701 0\uFF09" },
          templateRect: rectSchema("\u6A21\u677F\u77E9\u5F62\uFF08**templateFrame \u7684\u6E90\u5E27\u50CF\u7D20**\uFF0C\u5FC5\u987B\u6574\u5757\u843D\u5728\u5E27\u5185\uFF09"),
          inFrame: { type: "number", description: "\u5728\u54EA\u4E2A\u5E27\u91CC\u627E\uFF0C\u9ED8\u8BA4\u540C templateFrame" },
          searchRect: rectSchema("\u53EA\u5728\u8FD9\u4E2A\u77E9\u5F62\u91CC\u641C\uFF08\u6E90\u5E27\u50CF\u7D20\uFF0C\u9ED8\u8BA4\u6574\u5E45\uFF1B\u4F1A\u88AB\u5E27\u8FB9\u754C\u5939\u7D27\uFF09"),
          minScore: { type: "number", description: "\u5224\u5B9A\u9608\u503C\uFF0C\u9ED8\u8BA4 0.85\uFF080.90 \u4EE5\u4E0A\u53EF\u4FE1\uFF0C0.85~0.90 \u8C28\u614E\uFF0C\u66F4\u4F4E\u89C6\u4E3A\u5931\u8D25\uFF09" },
          source: sourceSchema()
        },
        required: ["templateRect"]
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        try {
          const templateRect = rectOf(args.templateRect);
          if (!templateRect) return fail("\u9700\u8981 templateRect {x,y,w,h}\uFF08\u6E90\u5E27\u50CF\u7D20\uFF0C\u56DB\u4E2A\u90FD\u662F\u6570\u5B57\uFF09");
          const searchRect = rectOf(args.searchRect);
          return json(
            await service.match({
              templateRect,
              ...typeof args.templateFrame === "number" ? { templateFrame: args.templateFrame } : {},
              ...typeof args.inFrame === "number" ? { inFrame: args.inFrame } : {},
              ...searchRect ? { searchRect } : {},
              ...args.source === "keyed" || args.source === "raw" ? { source: args.source } : {},
              ...typeof args.minScore === "number" ? { minScore: args.minScore } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_feature_fit",
      description: '\u7279\u5F81\u53CD\u63A8\uFF1A\u7528 1~2 \u4E2A\u300C\u59FF\u52BF\u65E0\u5173\u300D\u7684\u4E0D\u53D8\u7279\u5F81\uFF08\u773C\u775B\u3001\u5934\u9970\u3001\u7EBD\u6263\u5217\uFF09\u5BF9\u9F50\u4E24\u5E27/\u4E24\u6BB5\u7D20\u6750\uFF0C\u6C42\u51FA scale + \u5E73\u79FB\uFF08dx,dy\uFF09\uFF0C\u5E76\u628A\u53C2\u8003\u5E27\u7684\u951A\u70B9\u642C\u5230\u76EE\u6807\u5E27\u3002**\u59FF\u52BF\u5DEE\u5F02\u5927\u65F6\u7528\u5B83**\uFF08\u526A\u5F71\u4F1A\u56E0\u59FF\u52BF\u800C\u5931\u914D\uFF09\u3002\u6570\u5B66\uFF1Ap_target = p_ref \xD7 scale + (dx, dy)\uFF08\u6E90\u5E27\u50CF\u7D20\uFF09\uFF1B\u5355\u6A21\u677F\u53EA\u80FD\u5B9A\u5E73\u79FB\uFF0C\u53CC\u6A21\u677F\u7528\u4E24\u70B9\u95F4\u8DDD\u6BD4\u503C\u5B9A scale\uFF0C\u4E24\u4E2A\u6A21\u677F\u5404\u81EA\u53CD\u63A8\u7684\u5E73\u79FB\u5DEE\u5C31\u662F residualPx\uFF08>2px \u8BF4\u660E\u7279\u5F81\u88AB\u906E\u6321/\u5F62\u53D8\uFF0Cconfidence \u964D\u7EA7\uFF09\u3002\u53C2\u8003\u5E27\u4E24\u79CD\u7ED9\u6CD5\uFF1A{frame} \u7528\u5F53\u524D\u4F1A\u8BDD\u67D0\u5E27\uFF1B{imagePath} \u7528\u78C1\u76D8\u4E0A\u4E00\u5F20 PNG\uFF08\u4E0A\u4E00\u6BB5\u7D20\u6750\u5BFC\u51FA\u7684\u67D0\u5E27\uFF09\u2014\u2014\u8DE8\u7D20\u6750\u5BF9\u9F50\u9760\u8FD9\u6761\u3002\u8FD4\u56DE {frame,scale,dx,dy,score,residualPx,perTemplate,confidence}\uFF0C\u7ED9\u4E86 anchorX/anchorY \u624D\u6709 transferredAnchor\uFF08\u5F52\u4E00\u5316 0~1\u3001y-from-bottom\uFF0C\u4E0E meta.json \u540C\u53E3\u5F84\uFF1B\u53EA\u7ED9\u4E00\u4E2A\u65F6\u53E6\u4E00\u4E2A\u6309 0.5 \u8865\uFF09\u3002confidence\uFF1Ascore\u22650.90 \u4E14 residual<2px \u2192 high\uFF1B0.80~0.90 \u2192 medium\uFF08\u62FF\u8BED\u4E49\u70B9\u590D\u6838\uFF09\uFF1B\u66F4\u4F4E \u2192 low\uFF08\u522B\u7528\uFF09\u3002\u9650\u5E27\uFF1Asearch.frames \u7F3A\u7701/\u5199 "all" \u65F6\u6309 24 \u5E27\xD7720\xD7966 \u6298\u7B97\u62BD\u6837\uFF08\u5E27\u66F4\u5927\u81EA\u52A8\u66F4\u5C11\uFF09\uFF0C\u663E\u5F0F\u7ED9\u5E27\u53F7\u5217\u8868\u5219\u7167\u529E\u3002',
      parameters: {
        type: "object",
        properties: {
          reference: referenceSchema("\u53C2\u8003\u5E27\uFF08\u7279\u5F81\u662F\u4ECE\u5B83\u4E0A\u9762\u88C1\u7684\uFF09\u3002\u9ED8\u8BA4 {frame:0}"),
          templates: {
            type: "array",
            description: "\u7279\u5F81\u6A21\u677F\uFF0C\u5EFA\u8BAE 2 \u4E2A\uFF08\u5355\u6A21\u677F\u53EA\u80FD\u5B9A\u5E73\u79FB\uFF09\u3002rect \u662F**\u53C2\u8003\u5E27\u7684\u6E90\u5E27\u50CF\u7D20**\uFF1B\u4F18\u5148\u5934\u90E8\u7279\u5F81\uFF0C\u522B\u7528\u624B\u811A/\u62AB\u98CE\u4E0B\u6446",
            items: {
              type: "object",
              properties: {
                rect: rectSchema("\u7279\u5F81\u77E9\u5F62\uFF08\u53C2\u8003\u5E27\u7684\u6E90\u5E27\u50CF\u7D20\uFF09"),
                weight: { type: "number", description: "\u6743\u91CD\uFF0C\u9ED8\u8BA4 1\uFF08\u5934\u90E8\u7279\u5F81\u53EF\u4EE5\u7ED9\u9AD8\u4E00\u70B9\uFF09" }
              },
              required: ["rect"]
            }
          },
          anchorX: { type: "number", description: "\u53C2\u8003\u5E27\u4E0A\u7684\u951A\u70B9 x\uFF080~1\uFF0C\u5F52\u4E00\u5316\u3001\u6309\u53C2\u8003\u5E27\u5BBD\uFF09\uFF1B\u7ED9\u4E86\u624D\u56DE\u4F20 transferredAnchor" },
          anchorY: { type: "number", description: "\u53C2\u8003\u5E27\u4E0A\u7684\u951A\u70B9 y\uFF080~1\uFF0C**y-from-bottom**\uFF0C\u4E0E meta.json \u540C\u53E3\u5F84\uFF09" },
          search: {
            type: "object",
            description: "\u641C\u7D22\u8303\u56F4",
            properties: {
              frames: {
                description: '\u8981\u641C\u7684\u5E27\uFF1A\u5E27\u53F7\u6570\u7EC4\uFF0C\u6216 "all"\uFF08\u9ED8\u8BA4\uFF0C\u4F1A\u6309\u9884\u7B97\u62BD\u6837\uFF0C\u89C1\u63CF\u8FF0\uFF09',
                oneOf: [{ type: "array", items: { type: "number" } }, { type: "string", enum: ["all"] }]
              },
              scale: scaleSchema("\u5C3A\u5EA6\u8303\u56F4\uFF0C\u9ED8\u8BA4 0.85~1.15 step 0.01\uFF0831 \u6863\uFF1B\u5148\u7C97\u641C\u518D\u7CBE\u4FEE\uFF0C\u4E0D\u4F1A\u56E0\u4E3A 31 \u6863\u5C31\u6162\uFF09")
            }
          },
          source: sourceSchema()
        },
        required: ["templates"]
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        try {
          const templates = Array.isArray(args.templates) ? args.templates.map((row) => {
            const item = row;
            const rect = rectOf(item.rect);
            if (!rect) return void 0;
            return { rect, ...typeof item.weight === "number" ? { weight: item.weight } : {} };
          }).filter((one3) => one3 !== void 0) : [];
          if (templates.length === 0) return fail("\u9700\u8981 templates\uFF1A[{rect:{x,y,w,h}},\u2026]\uFF08\u5EFA\u8BAE 2 \u4E2A\uFF0Crect \u662F\u53C2\u8003\u5E27\u7684\u6E90\u5E27\u50CF\u7D20\uFF09");
          const search = {};
          const rawSearch = args.search && typeof args.search === "object" ? args.search : {};
          if (rawSearch.frames === "all") search.frames = "all";
          else if (Array.isArray(rawSearch.frames)) {
            search.frames = rawSearch.frames.filter((one3) => typeof one3 === "number");
          }
          const scale = scaleRangeOf(rawSearch.scale);
          if (scale) search.scale = scale;
          return json(
            await service.featureFit({
              reference: referenceOf(args.reference),
              templates,
              ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
              ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {},
              ...Object.keys(search).length > 0 ? { search } : {},
              ...args.source === "keyed" || args.source === "raw" ? { source: args.source } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_silhouette_fit",
      description: '\u526A\u5F71\u62DF\u5408\uFF1A\u62FF\u53C2\u8003\u5E27\u7684\u526A\u5F71\u5F53\u5C3A\u5B50\uFF0C\u5728\u76EE\u6807\u52A8\u753B\u91CC\u627E\u59FF\u52BF\u6700\u63A5\u8FD1\u7684\u90A3\u4E00\u5E27\uFF0C\u8FD4\u56DE {frame,iou,scale,dx,dy,confidence}\u3002\u540C\u89D2\u8272\u6279\u91CF\u5BF9\u9F50\u7684\u4E3B\u529B\uFF08idle \u7684\u526A\u5F71\u53BB\u5BF9\u9F50 walk/idle2 \u8FD9\u7C7B\uFF09\u3002mask \u9ED8\u8BA4 body-core = alpha \u9608\u503C \u2192 **\u6700\u5927\u8FDE\u901A\u57DF**\uFF08\u53BB\u6389\u6F02\u6D6E\u7279\u6548/\u624B\uFF09\u2192 1px \u8150\u8680\uFF1Braw \u53EA\u6309 alpha \u9608\u503C\u3002**\u4E09\u6863\u5FC5\u987B\u770B IoU\uFF0C\u4E0D\u8BB8\u786C\u62D3\u5370**\uFF1A\u22650.90 \u7F29\u653E\u4E0E\u5E73\u79FB\u90FD\u53EF\u4FE1\uFF08transferredAnchor.anchorSource="silhouette"\uFF0C\u53EF\u62D3\u5370\uFF09\uFF1B0.75~0.90 \u53EA\u91C7\u7528 scale\uFF08anchorSource="semantic-required"\uFF0C\u951A\u70B9\u5FC5\u987B\u8D70\u8BED\u4E49\u70B9\uFF09\uFF1B<0.75 \u2192 confidence:"low" \u4E14 transferredAnchor \u76F4\u63A5\u7ED9 null\uFF08\u8FD9\u6BB5\u52A8\u753B\u91CC\u6CA1\u6709\u59FF\u52BF\u63A5\u8FD1\u7684\u5E27\uFF09\u3002\u5750\u6807\u540C sprite_match\uFF1A\u6E90\u5E27\u50CF\u7D20\u3001space \u7531\u8F93\u5165\u56FE\u51B3\u5B9A\uFF1Bp_target = p_ref \xD7 scale + (dx, dy)\u3002\u53C2\u8003\u5E27\u53EF\u4EE5\u662F {frame}\uFF08\u5F53\u524D\u4F1A\u8BDD\u67D0\u5E27\uFF09\u6216 {imagePath}\uFF08\u78C1\u76D8\u4E0A\u4E00\u5F20 PNG\uFF0C\u8DE8\u7D20\u6750\u9760\u8FD9\u6761\uFF09\u3002\u6027\u80FD\uFF1A\u7C97\u641C\u5728 1/4 \u5206\u8FA8\u7387\uFF08\u8D28\u5FC3\u5B9A\u521D\u503C\uFF09+ \u539F\u5206\u8FA8\u7387 \xB14px \u7CBE\u4FEE\uFF0C\u62A5\u7684 IoU \u662F\u539F\u5206\u8FA8\u7387\u7B97\u7684\uFF1Btarget.frames \u7F3A\u7701/\u5199 "all" \u65F6\u6309 24 \u5E27\xD7720\xD7966 \u6298\u7B97\u62BD\u6837\uFF0C\u8981\u5168\u8DD1\u5C31\u663E\u5F0F\u7ED9\u5E27\u53F7\u5217\u8868\u3002',
      parameters: {
        type: "object",
        properties: {
          reference: referenceSchema("\u53C2\u8003\u5E27\uFF08\u5C3A\u5B50\uFF09\u3002\u9ED8\u8BA4 {frame:0}"),
          target: {
            type: "object",
            description: "\u5728\u54EA\u4E9B\u5E27\u91CC\u627E",
            properties: {
              frames: {
                description: '\u5E27\u53F7\u6570\u7EC4\u6216 "all"\uFF08\u9ED8\u8BA4\uFF0C\u4F1A\u6309\u9884\u7B97\u62BD\u6837\uFF09',
                oneOf: [{ type: "array", items: { type: "number" } }, { type: "string", enum: ["all"] }]
              }
            }
          },
          mask: {
            type: "string",
            enum: ["raw", "body-core"],
            description: "\u63A9\u819C\u53E3\u5F84\uFF1Abody-core\uFF08\u9ED8\u8BA4\uFF09= \u6700\u5927\u8FDE\u901A\u57DF + 1px \u8150\u8680\uFF0C\u53BB\u7279\u6548/\u53BB\u624B\uFF1Braw = \u53EA\u6309 alpha \u9608\u503C\uFF08\u6548\u679C\u7269\u672C\u8EAB\u5C31\u662F\u526A\u5F71\u7684\u4E00\u90E8\u5206\u65F6\u624D\u7528\uFF09"
          },
          search: {
            type: "object",
            description: "\u641C\u7D22\u8303\u56F4",
            properties: {
              scale: scaleSchema("\u5C3A\u5EA6\u8303\u56F4\uFF0C\u9ED8\u8BA4 0.85~1.15 step 0.05\uFF08\u6700\u591A 9 \u6863\uFF1B\u7ED9\u66F4\u7EC6\u7684\u6B65\u957F\u4F1A\u81EA\u52A8\u5747\u5206\u6574\u4E2A\u533A\u95F4\uFF09")
            }
          },
          alphaThreshold: { type: "number", description: "alpha \u9608\u503C\uFF08\u9ED8\u8BA4 32\uFF09" },
          anchorX: { type: "number", description: "\u53C2\u8003\u5E27\u4E0A\u7684\u951A\u70B9 x\uFF080~1\uFF09\uFF1B\u7ED9\u4E86\u624D\u56DE\u4F20 transferredAnchor" },
          anchorY: { type: "number", description: "\u53C2\u8003\u5E27\u4E0A\u7684\u951A\u70B9 y\uFF080~1\uFF0Cy-from-bottom\uFF09" },
          source: sourceSchema()
        }
      },
      output: OUT,
      timeoutMs: 24e4,
      async execute(args) {
        try {
          const rawTarget = args.target && typeof args.target === "object" ? args.target : {};
          const target = {};
          if (rawTarget.frames === "all") target.frames = "all";
          else if (Array.isArray(rawTarget.frames)) {
            target.frames = rawTarget.frames.filter((one3) => typeof one3 === "number");
          }
          const rawSearch = args.search && typeof args.search === "object" ? args.search : {};
          const scale = scaleRangeOf(rawSearch.scale);
          return json(
            await service.silhouetteFit({
              reference: referenceOf(args.reference),
              ...Object.keys(target).length > 0 ? { target } : {},
              ...args.mask === "raw" || args.mask === "body-core" ? { mask: args.mask } : {},
              ...scale ? { search: { scale } } : {},
              ...typeof args.alphaThreshold === "number" ? { alphaThreshold: args.alphaThreshold } : {},
              ...typeof args.anchorX === "number" ? { anchorX: args.anchorX } : {},
              ...typeof args.anchorY === "number" ? { anchorY: args.anchorY } : {},
              ...args.source === "keyed" || args.source === "raw" ? { source: args.source } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_verify",
      description: '\u4E00\u6279\u4EA7\u7269\u7684**\u4E00\u81F4\u6027\u81EA\u68C0**\uFF08\u7EAF\u8BFB meta\uFF0C\u4E0D\u89E3\u7801\u56FE\u7247\uFF09\uFF1A\u7EC4\u5185\u8EAB\u9AD8\u65B9\u5DEE \u22641%\u3001\u951A\u70B9 X \u504F\u5DEE \u22642px\u3001\u951A\u70B9\u53E3\u5F84\u4E00\u81F4\u3001\u5FC5\u5907\u5B57\u6BB5\u9F50\u5168\u3002\u89E3\u51B3\u7684\u662F"\u6BCF\u6761\u5355\u770B\u90FD\u6CA1\u4E8B\u3001\u6574\u7EC4\u4E0D\u50CF\u8BDD"\u2014\u20142026-11-13 \u90A3\u6279 6 \u6761\u52A8\u753B\u5355\u4EFD\u5168\u7EFF\uFF0C\u7EC4\u5185\u8EAB\u9AD8\u5DEE\u5230 \xB15%\uFF0C\u5168\u9760\u4EBA\u773C\u624D\u53D1\u73B0\u3002\u5165\u53C2\u4E8C\u9009\u4E00\uFF1Ametas \u76F4\u63A5\u7ED9\u5BF9\u8C61\u6570\u7EC4\uFF0C\u6216 paths \u7ED9 meta.json / \u76EE\u5F55\uFF08\u76EE\u5F55\u91CC\u6240\u6709 .json \u4F1A\u88AB\u5F53\u6210 meta \u8BFB\uFF09\u3002\u57FA\u51C6\u9ED8\u8BA4\u53D6\u7EC4\u5185\u4E2D\u4F4D\u6570\uFF08\u79BB\u7FA4\u70B9\u4E0D\u4F1A\u628A\u57FA\u51C6\u5E26\u8DD1\uFF09\uFF0C\u4E5F\u53EF\u4EE5\u7528 referenceCharHeight \u6307\u5B9A\uFF08\u8DE8\u6279\u6B21\u6CBF\u7528\u4E0A\u4E00\u6279\u7684\u5C3A\u5B50\uFF09\u3002\u8FD4\u56DE {ok,count,reference,tolerance,items[{name,charHeightPx,deltaPct,anchorXPx,deltaAnchorXPx,problems}],warnings}\uFF1Bok=false \u65F6\u9010\u6761 warnings \u4F1A\u5199\u6E05\u662F\u54EA\u4E00\u6761\u3001\u504F\u4E86\u591A\u5C11\u3001\u5BB9\u5DEE\u591A\u5C11\u3002\u6CE8\u610F\u5B83\u53EA\u56DE\u7B54"\u8FD9\u4E00\u7EC4\u5F7C\u6B64\u81EA\u6D3D\u5417"\uFF0C"\u6BCF\u6761\u672C\u8EAB\u51C6\u4E0D\u51C6"\u8981\u9760 measure/export \u7684\u6210\u54C1\u5B9E\u6D4B\u3002',
      parameters: {
        type: "object",
        properties: {
          paths: {
            type: "array",
            items: { type: "string" },
            description: "meta.json \u7684\u8DEF\u5F84\u6216\u5305\u542B\u5B83\u4EEC\u7684\u76EE\u5F55\uFF08\u76F8\u5BF9\u8DEF\u5F84\u6309\u5BFC\u51FA\u76EE\u5F55\u89E3\u6790\uFF09"
          },
          metas: {
            type: "array",
            items: { type: "object" },
            description: "\u76F4\u63A5\u7ED9 meta \u5BF9\u8C61\u6570\u7EC4\uFF08\u4E0E paths \u53EF\u540C\u65F6\u7528\uFF0C\u7ED3\u679C\u662F\u4E24\u8005\u5408\u5E76\uFF09"
          },
          referenceCharHeight: { type: "number", description: "\u57FA\u51C6\u8EAB\u9AD8\uFF08\u4E0D\u7ED9\u5C31\u53D6\u7EC4\u5185\u4E2D\u4F4D\u6570\uFF09" },
          heightPct: { type: "number", description: "\u8EAB\u9AD8\u5141\u8BB8\u7684\u76F8\u5BF9\u504F\u5DEE\uFF0C\u9ED8\u8BA4 0.01\uFF081%\uFF09" },
          anchorPx: { type: "number", description: "\u951A\u70B9 X \u5141\u8BB8\u7684\u6E90\u5E27\u50CF\u7D20\u504F\u5DEE\uFF0C\u9ED8\u8BA4 2" }
        }
      },
      output: OUT,
      timeoutMs: 2e4,
      async execute(args) {
        try {
          return json(
            await service.verify({
              ...Array.isArray(args.paths) ? { paths: args.paths.filter((one3) => typeof one3 === "string") } : {},
              ...Array.isArray(args.metas) ? { metas: args.metas.filter((one3) => one3 && typeof one3 === "object") } : {},
              ...typeof args.referenceCharHeight === "number" ? { referenceCharHeight: args.referenceCharHeight } : {},
              ...typeof args.heightPct === "number" ? { heightPct: args.heightPct } : {},
              ...typeof args.anchorPx === "number" ? { anchorPx: args.anchorPx } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_baseline",
      description: '\u51C6\u7EF3\u56FE\uFF1A\u628A**\u4E00\u7EC4\u56FE\u96C6**\u6309\u5404\u81EA meta \u91CC\u7684 anchorX/anchorY \u5BF9\u9F50\u5230\u540C\u4E00\u6761**\u5730\u5E73\u7EBF**\u3001\u518D\u753B\u4E0A\u5934\u9876\u7EBF\uFF0C\u4F9B\u4EBA\u76EE\u89C6\u9A8C\u6536\uFF08skill \xA79 \u7B2C 3 \u6761\uFF09\u3002\u6BCF\u5F20\u56FE\u53D6 `cellIndex` \u683C\uFF08\u9ED8\u8BA4 0=\u9996\u5E27\uFF1B**\u4E5F\u53EF\u4EE5\u7ED9 "tallest"/"median"**\u2014\u2014\u59FF\u52BF\u5DEE\u5F02\u5927\u7684\u52A8\u753B\u7528\u9996\u5E27\u7684 bbox \u9AD8\u4F1A\u8BEF\u5224\u8EAB\u9AD8\u4E0D\u4E00\u81F4\uFF09\uFF0C\u6309\u8DEF\u5F84\u987A\u5E8F\u6A2A\u5411\u6392\u5F00\u3002\u753B\u4E09\u6761\u53C2\u8003\u7EBF\uFF1A\u5730\u5E73\u7EBF\uFF08\u9752\uFF0C= \u951A\u70B9\u6240\u5728\u884C\uFF09\u3001\u5934\u9876\u7EBF\uFF08\u54C1\u7EA2\uFF0C= \u5404\u683C\u5B9E\u6D4B\u6700\u9AD8\u70B9\u7684**\u4E2D\u4F4D\u6570**\u884C\uFF09\u3001\u6BCF\u683C\u7684\u7AD6\u5411\u4E2D\u8F74\uFF08\u7EFF\uFF0C= \u951A\u70B9 x\uFF09\uFF1B\u6BCF\u683C\u5934\u9876\u518D\u70B9\u4E00\u4E2A\u5C0F\u5341\u5B57\uFF0C\u770B\u5F97\u51FA\u7EBF\u662F\u600E\u4E48\u6765\u7684\u3002**meta \u662F\u786C\u8981\u6C42**\uFF1A`x.png` \u627E\u540C\u76EE\u5F55 `x.meta.json`\uFF0C\u518D\u9000\u56DE `x.json`\uFF1B\u627E\u4E0D\u5230\u76F4\u63A5\u62A5\u9519\uFF08\u4E0D\u731C\u951A\u70B9\uFF09\uFF0Cmeta \u91CC\u7F3A cellWidth/cellHeight/anchorX/anchorY \u4E5F\u62A5\u9519\uFF08\u8001\u4EA7\u7269\u5148\u91CD\u65B0 export\uFF09\u3002\u26A0\uFE0F \u8FD9\u91CC\u91CF\u7684\u662F**\u6210\u54C1\u50CF\u7D20**\uFF08\u89E3 PNG \u2192 \u6309\u683C\u5207 \u2192 alpha \u5305\u56F4\u76D2\uFF09\uFF0C\u4E0D\u662F meta \u7684\u53C2\u6570\u56DE\u663E\u3002\u5E95\u8272**\u4E0D\u7ED9\u5C31\u6309\u4E3B\u4F53\u4EAE\u5EA6\u81EA\u9002\u5E94**\uFF08\u504F\u4EAE\u2192\u6DF1\u5E95 #202030\u3001\u504F\u6697\u2192\u6D45\u5E95 #f2f2f5\uFF09\uFF0C\u7ED9\u7684\u663E\u5F0F\u503C\u6C38\u8FDC\u8D62\u3002\u951A\u70B9\u53E3\u5F84\u4F1A\u6821\u9A8C\uFF1A\u4E00\u7EC4\u91CC anchorConvention \u6DF7\u7528\u3001\u6216 anchorY \u4E0E anchorYTopDown \u5BF9\u4E0D\u4E0A\u90FD\u4F1A warning\uFF08\u53E3\u5F84\u4E0D\u4E00\u81F4=\u6574\u6761\u5730\u5E73\u7EBF\u5E73\u79FB\uFF09\u3002\u8F93\u51FA `<outDir>/_debug/baseline-<ts>.png`\uFF08outDir \u9ED8\u8BA4\u53D6\u6240\u6709\u8F93\u5165\u8DEF\u5F84\u7684\u516C\u5171\u7236\u76EE\u5F55\uFF09\u3002\u8FD4\u56DE {ok,path,width,height,baselineY,headTopY,background,cellIndexUsed,items[{name,cellIndex,charHeightPx,\u2026}],warnings}\uFF1B\u7EC4\u5185\u8EAB\u9AD8\u5DEE >1% \u65F6\u4F1A\u5199 warning\u3002',
      parameters: {
        type: "object",
        properties: {
          paths: {
            type: "array",
            items: { type: "string" },
            description: "\u56FE\u96C6\u8DEF\u5F84\uFF08png\uFF0C\u76F8\u5BF9\u8DEF\u5F84\u6309\u5BFC\u51FA\u76EE\u5F55\u89E3\u6790\uFF09\uFF1B\u987A\u5E8F\u5C31\u662F\u51C6\u7EF3\u56FE\u91CC\u4ECE\u5DE6\u5230\u53F3\u7684\u987A\u5E8F"
          },
          cellIndex: {
            oneOf: [{ type: "number" }, { type: "string", enum: ["tallest", "median"] }],
            description: '\u53D6\u54EA\u4E00\u683C\uFF1A\u4E0D\u4F20=0\uFF08\u9996\u5E27\uFF0C\u5411\u540E\u517C\u5BB9\uFF09\uFF1B"tallest"=\u8BED\u4E49\u8EAB\u9AD8\u6700\u5927\u7684\u90A3\u4E00\u683C\uFF08\u731C\u4E0D\u5230\u8BED\u4E49\u8EAB\u9AD8\u5C31\u9000\u56DE bbox \u9AD8\uFF0C\u9002\u5408\u5439\u54E8/\u60CA\u5413\u8FD9\u7C7B\u59FF\u52BF\u5DEE\u5F02\u5927\u7684\u52A8\u753B\uFF09\uFF1B"median"=bbox \u9AD8\u6700\u63A5\u8FD1\u4E2D\u4F4D\u6570\u7684\u90A3\u4E00\u683C\u3002\u56FA\u5B9A\u683C\u53F7\u4ECD\u53EF\u4F20\u6570\u5B57\u3002'
          },
          gap: { type: "number", description: "\u683C\u4E0E\u683C\u7684\u6A2A\u5411\u7A7A\u9699\uFF08\u50CF\u7D20\uFF0C\u9ED8\u8BA4 8\uFF09" },
          background: {
            type: "string",
            description: "\u5E95\u8272 #RRGGBB\u3002\u4E0D\u7ED9\u5C31\u6309\u4E3B\u4F53\u4EAE\u5EA6\u81EA\u9002\u5E94\uFF08\u6D45\u8272\u89D2\u8272\u2192\u6DF1\u5E95\u3001\u6DF1\u8272\u89D2\u8272\u2192\u6D45\u5E95\uFF09\uFF1B\u7ED9\u4E86\u5C31\u7528\u7ED9\u7684"
          },
          padding: { type: "number", description: "\u56DB\u5468\u7559\u767D\uFF08\u50CF\u7D20\uFF0C\u9ED8\u8BA4 4\uFF09" },
          outDir: { type: "string", description: "\u8F93\u51FA\u6839\u76EE\u5F55\uFF08\u9ED8\u8BA4\u53D6\u6240\u6709\u8F93\u5165\u8DEF\u5F84\u7684\u516C\u5171\u7236\u76EE\u5F55\uFF09" }
        },
        required: ["paths"]
      },
      output: OUT,
      timeoutMs: 12e4,
      async execute(args) {
        try {
          const cellIndex = args.cellIndex;
          return json(
            await service.baseline({
              paths: (Array.isArray(args.paths) ? args.paths : []).filter((one3) => typeof one3 === "string"),
              ...typeof cellIndex === "number" && Number.isFinite(cellIndex) ? { cellIndex } : cellIndex === "tallest" || cellIndex === "median" ? { cellIndex } : {},
              ...typeof args.gap === "number" ? { gap: args.gap } : {},
              ...typeof args.background === "string" ? { background: args.background } : {},
              ...typeof args.padding === "number" ? { padding: args.padding } : {},
              ...typeof args.outDir === "string" ? { outDir: args.outDir } : {}
            })
          );
        } catch (error) {
          return fail(error);
        }
      }
    },
    {
      name: "sprite_guide",
      description: "\u8FD4\u56DE\u8FD9\u5957\u5DE5\u5177\u7684\u5B8C\u6574\u6307\u5357\uFF08\u65B9\u6CD5\u8BBA / \u516D\u6B65\u539F\u8BED / \u53C2\u6570\u8BED\u4E49\u8868 / \u75C7\u72B6\u901F\u67E5 / \u5750\u6807\u6362\u7B97 / \u951A\u70B9\u53E3\u5F84\uFF09\u3002\u5B83\u4E0E skill `dafeiyu-sprite` \u662F\u540C\u4E00\u4EFD\u5185\u5BB9\uFF1A\u4F18\u5148\u7528 skill\uFF0C\u52A0\u8F7D\u4E0D\u5230\u518D\u8C03\u5B83\u3002",
      parameters: { type: "object", properties: {} },
      output: OUT,
      timeoutMs: 1e4,
      async execute() {
        return options?.guideBody?.() ?? SPRITE_GUIDE;
      }
    }
  ];
}

// src/sprite/skill.ts
import { cpSync, existsSync as existsSync3, mkdirSync as mkdirSync2, readFileSync as readFileSync3, readdirSync as readdirSync2, rmSync as rmSync2, statSync as statSync2, writeFileSync as writeFileSync3 } from "node:fs";
import path4 from "node:path";
var SPRITE_SKILL_NAME = "dafeiyu-sprite";
var VERSION_FILE = ".dafeiyu-skill-version";
function fingerprint(dir) {
  const walk = (base, rel) => {
    let entries;
    try {
      entries = readdirSync2(path4.join(base, rel), { withFileTypes: true });
    } catch {
      return [];
    }
    const out = [];
    for (const entry of [...entries].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const childRel = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) out.push(...walk(base, childRel));
      else {
        try {
          out.push(`${childRel}:${statSync2(path4.join(base, childRel)).size}`);
        } catch {
          out.push(`${childRel}:?`);
        }
      }
    }
    return out;
  };
  return walk(dir, "").filter((line) => !line.startsWith(VERSION_FILE)).join("|");
}
function listFiles(base, rel = "") {
  let entries;
  try {
    entries = readdirSync2(path4.join(base, rel), { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const entry of [...entries].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const childRel = rel === "" ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) out.push(...listFiles(base, childRel));
    else out.push(childRel);
  }
  return out;
}
function verifySkillInstall(deps) {
  const problems = [];
  const files = listFiles(deps.assetsRoot);
  if (!files.includes("SKILL.md")) problems.push("\u5305\u5185\u6CA1\u6709 SKILL.md");
  for (const rel of files) {
    const target = path4.join(deps.targetDir, rel);
    if (!existsSync3(target)) {
      problems.push(`\u6CA1\u94FA\u5230\uFF1A${rel}`);
      continue;
    }
    try {
      if (!readFileSync3(path4.join(deps.assetsRoot, rel)).equals(readFileSync3(target))) problems.push(`\u5185\u5BB9\u4E0D\u4E00\u81F4\uFF1A${rel}`);
    } catch (error) {
      problems.push(`\u8BFB\u4E0D\u51FA\u6765\uFF1A${rel}\uFF08${String(error?.message ?? error).slice(0, 60)}\uFF09`);
    }
  }
  return { ok: problems.length === 0, problems };
}
function installBundledSkills(deps) {
  let entries;
  try {
    entries = readdirSync2(deps.assetsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => ({ name: entry.name, dir: path4.join(deps.assetsRoot, entry.name) })).filter((entry) => existsSync3(path4.join(entry.dir, "SKILL.md")));
  } catch (error) {
    return { ok: false, installed: [], reason: `missing-asset: ${String(error?.message ?? error)}` };
  }
  if (entries.length === 0) return { ok: false, installed: [], reason: `no-skill-under: ${deps.assetsRoot}` };
  const installed = [];
  for (const entry of entries) {
    const target = path4.join(deps.dshHome, "skills", entry.name);
    const stamp = path4.join(target, VERSION_FILE);
    try {
      if (existsSync3(stamp) && fingerprint(entry.dir) === fingerprint(target)) continue;
      mkdirSync2(path4.dirname(target), { recursive: true });
      if (existsSync3(target)) rmSync2(target, { recursive: true, force: true });
      cpSync(entry.dir, target, { recursive: true });
      writeFileSync3(stamp, `${deps.version}
`, "utf8");
      installed.push(entry.name);
      const check = verifySkillInstall({ assetsRoot: entry.dir, targetDir: target });
      if (!check.ok) {
        deps.log(`\u5185\u7F6E skill\u300C${entry.name}\u300D\u94FA\u5B8C\u81EA\u68C0\u6CA1\u901A\u8FC7\uFF08\u5DE5\u5177\u672C\u8EAB\u7167\u5E38\u53EF\u7528\uFF0C\u6307\u5357\u53EF\u80FD\u662F\u6B8B\u7F3A\u7684\uFF09`, {
          problems: check.problems.slice(0, 5).join("\uFF1B")
        });
        return { ok: false, installed, reason: `verify-failed: ${entry.name}\uFF08${check.problems[0] ?? "\u672A\u77E5"}\uFF09` };
      }
    } catch (error) {
      deps.log("\u94FA skill \u5931\u8D25\uFF08\u4E0D\u5F71\u54CD\u5DE5\u5177\u672C\u8EAB\uFF09", {
        skill: entry.name,
        message: String(error?.message ?? error).slice(0, 120)
      });
      return { ok: installed.length > 0, installed, reason: `copy-failed: ${entry.name}` };
    }
  }
  if (installed.length > 0) deps.log("\u5185\u7F6E skill \u5DF2\u94FA\u5F00", { skills: installed.join(","), version: deps.version });
  return { ok: true, installed };
}
var cachedBody;
function readSpriteSkillBody(assetsRoot) {
  if (cachedBody !== void 0) return cachedBody;
  try {
    const raw = readFileSync3(path4.join(assetsRoot, "SKILL.md"), "utf8");
    cachedBody = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
  } catch {
    cachedBody = SPRITE_GUIDE;
  }
  return cachedBody;
}

// src/sprite/start.ts
function packageRoot() {
  try {
    return path5.resolve(path5.dirname(fileURLToPath(import.meta.url)), "..", "..");
  } catch {
    return process.cwd();
  }
}
function packageVersion() {
  try {
    const raw = readFileSync4(path5.join(packageRoot(), "package.json"), "utf8");
    const parsed = JSON.parse(raw);
    return typeof parsed.version === "string" ? parsed.version : "unknown";
  } catch {
    return "unknown";
  }
}
function startSprite(ctx, deps) {
  const probe = {};
  let stopped = false;
  let toolTimer;
  const toolHtmlPath = deps.toolHtmlPath ?? path5.join(packageRoot(), "assets", "sprite", "sprite-tool.html");
  const outDir = deps.outDir ?? path5.join(deps.dshHome, "storages", "dsh-remote-dafeiyu", "sprite-out");
  const skillAssetsRoot = path5.join(packageRoot(), "assets", "skills", SPRITE_SKILL_NAME);
  let service;
  if (deps.enabled === false) {
    probe.service = "disabled";
  } else if (!existsSync4(toolHtmlPath)) {
    probe.service = `missing-tool-html: ${toolHtmlPath}`;
    deps.log("\u5E8F\u5217\u5E27\u5DE5\u5177\u9875\u4E0D\u5B58\u5728\uFF08\u5DE5\u5177\u4E0D\u4F1A\u6CE8\u518C\uFF09", { path: toolHtmlPath });
  } else {
    try {
      service = createSpriteService({ toolHtmlPath, outDir, log: deps.log });
      probe.service = "ready";
      try {
        const installed = installBundledSkills({
          dshHome: deps.dshHome,
          assetsRoot: path5.join(packageRoot(), "assets", "skills"),
          version: packageVersion(),
          log: deps.log
        });
        probe.skills = installed.ok ? `installed(${installed.installed.length})` : `skipped: ${installed.reason ?? "unknown"}`;
      } catch (error) {
        probe.skills = `threw: ${String(error?.message ?? error).slice(0, 80)}`;
      }
      void sweepOrphanBrowsers(deps.log).then((count) => {
        if (count > 0) probe.orphansSwept = String(count);
      }).catch(() => void 0);
    } catch (error) {
      service = void 0;
      probe.service = `threw: ${String(error?.message ?? error).slice(0, 120)}`;
    }
  }
  let toolCount = 0;
  let toolsRegistered = false;
  const tryToolsOnce = () => {
    if (toolsRegistered || stopped) return toolsRegistered;
    if (!service) return false;
    try {
      const tools = ctx.get?.("tools", true);
      if (!tools || typeof tools.register !== "function") {
        if (probe.tools === void 0) probe.tools = "no-tools";
        return false;
      }
      const definitions = buildTools(service, { guideBody: () => readSpriteSkillBody(skillAssetsRoot) });
      for (const definition of definitions) tools.register(definition);
      toolCount = definitions.length;
      toolsRegistered = true;
      probe.tools = `registered(${toolCount})`;
      return true;
    } catch (error) {
      probe.tools = `threw: ${String(error?.message ?? error).slice(0, 120)}`;
      return false;
    }
  };
  if (service) {
    tryToolsOnce();
    if (!toolsRegistered) {
      let attempts = 0;
      try {
        toolTimer = setInterval(() => {
          attempts += 1;
          if (stopped || toolsRegistered) {
            if (toolTimer !== void 0) clearInterval(toolTimer);
            return;
          }
          if (tryToolsOnce()) {
            if (toolTimer !== void 0) clearInterval(toolTimer);
            return;
          }
          if (attempts >= 60) {
            if (toolTimer !== void 0) clearInterval(toolTimer);
            probe.tools = `${probe.tools ?? "none"} (poll gave up after ${attempts})`;
            deps.log("\u5E8F\u5217\u5E27\u5DE5\u5177\u6CA1\u6302\u4E0A\uFF1A\u7B49\u4E86 30 \u79D2\u6CA1\u7B49\u5230 tools");
          }
        }, 500);
        toolTimer.unref?.();
      } catch (error) {
        probe["pollThrew:tools"] = String(error?.message ?? error).slice(0, 160);
      }
    }
  } else {
    probe.tools = "skipped";
  }
  try {
    const systemPrompt = ctx.get?.("systemPrompt", true);
    if (service && systemPrompt && typeof systemPrompt.section === "function") {
      systemPrompt.section({ name: "dafeiyu:sprite", order: 10091, text: SPRITE_GUIDANCE });
      probe.section = "registered";
    } else {
      probe.section = service ? "no-systemPrompt" : "skipped";
    }
  } catch (error) {
    probe.section = `threw: ${String(error?.message ?? error).slice(0, 120)}`;
  }
  let web;
  let unregister;
  let started = false;
  const tryStart = () => {
    if (started || stopped || !web || !service) return;
    started = true;
    try {
      unregister = web.register({
        kind: "exact",
        path: SPRITE_PAGE_ROUTE,
        auth: "anonymous",
        handler: spritePageHandler({ toolHtmlPath, log: deps.log })
      });
      probe.routes = "registered";
    } catch (error) {
      probe.routes = `register threw: ${String(error?.message ?? error).slice(0, 80)}`;
      started = false;
    }
  };
  const acceptWeb = (value, via) => {
    if (!value || typeof value !== "object") return false;
    if (typeof value.register !== "function") {
      probe.webServer = "object without register()";
      return false;
    }
    web = value;
    probe.webServer = via;
    tryStart();
    return true;
  };
  const pickFrom = (source) => {
    if (!source || typeof source !== "object") return void 0;
    const asContext = source;
    if (typeof asContext.get === "function") {
      try {
        const got = asContext.get("webServer", true);
        if (got) return got;
      } catch {
      }
    }
    try {
      return source["webServer"];
    } catch {
      return void 0;
    }
  };
  try {
    const found = ctx.get?.("webServer", true);
    if (found) acceptWeb(found, "via get");
    else probe.webServer = "none";
  } catch (error) {
    probe.webServer = `get threw: ${String(error?.message ?? error).slice(0, 80)}`;
  }
  try {
    ctx.inject?.(["webServer"], ((...args) => {
      try {
        for (const candidate of [args[0], ...args, ctx]) {
          if (acceptWeb(pickFrom(candidate), "via inject")) return;
        }
      } catch (error) {
        probe["injectThrew:webServer"] = String(error?.message ?? error).slice(0, 160);
      }
    }));
  } catch (error) {
    probe["injectThrew:webServer"] = String(error?.message ?? error).slice(0, 160);
  }
  return {
    probe,
    service,
    stop() {
      if (stopped) return;
      stopped = true;
      if (toolTimer !== void 0) {
        clearInterval(toolTimer);
        toolTimer = void 0;
      }
      try {
        unregister?.();
      } catch {
      }
      void service?.stop().catch(() => void 0);
    }
  };
}

// src/sprite-t0143/start.ts
import path7 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/sprite-t0143/service.ts
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync as existsSync5 } from "node:fs";
import { readFile } from "node:fs/promises";
import path6 from "node:path";

// src/sprite-t0143/types.ts
var TASKS = ["run", "analyze", "batch", "batchAnalyze", "intent"];
var MODES = ["attack", "once", "loop"];
var CHECKS = ["check", "deep", "repeat"];
var TOPICS = ["workflow", "params"];
var fields = {
  guide: { topic: { type: "string", enum: TOPICS } },
  doctor: {},
  run: {
    source: { type: "string", description: "\u672C\u5730\u89C6\u9891\u6216\u4EFB\u52A1 JSON \u7EDD\u5BF9\u8DEF\u5F84\u3002\u6279\u91CF\u4E0E\u5C40\u90E8\u62A0\u56FE\u4FDD\u62A4\u7528 JSON\uFF0Crefine \u5199\u5728\u6587\u4EF6\u5185" },
    task: { type: "string", enum: TASKS },
    mode: { type: "string", enum: MODES },
    reference: { type: "string", description: "\u6807\u5B9A\u7528\u540C\u89D2\u8272\u7AD9\u59FF meta \u7EDD\u5BF9\u8DEF\u5F84" },
    height: { type: "integer", minimum: 24, maximum: 2048, description: "\u76EE\u6807\u7AD9\u9AD8 px" },
    cellHeight: { type: "integer", minimum: 24, maximum: 2048 },
    end: { type: "number", description: "\u622A\u5230\u7B2C\u51E0\u79D2\uFF0C\u4E0D\u542B\u7EC8\u70B9" },
    count: { type: "integer", minimum: 6, multipleOf: 6 }
  },
  verify: {
    run: { type: "string", description: "\u5355\u6761\u7ED3\u679C\u7684 out \u76EE\u5F55" },
    mode: { type: "string", enum: CHECKS }
  }
};
var limits = { guide: 15e3, doctor: 3e4, run: 9e5, verify: 9e5 };

// src/sprite-t0143/service.ts
function one(list, key, fallback) {
  if (key === void 0) return fallback;
  if (typeof key === "string" && list.includes(key)) return key;
  throw new Error("\u53EF\u7528\u503C\u4E3A " + list.join(" / "));
}
function inputFile(key, value) {
  if (typeof value !== "string" || !path6.isAbsolute(value) || value.includes("\0") || process.platform === "win32" && !/^[A-Za-z]:[\\/]/.test(value)) {
    throw new Error(key + " \u9700\u8981\u672C\u5730\u6587\u4EF6\u7EDD\u5BF9\u8DEF\u5F84");
  }
  return path6.normalize(value);
}
function command(op, args) {
  if (op === "doctor") return ["doctor"];
  const out = "--out=run-" + randomUUID();
  if (op === "verify") {
    const mode = one(CHECKS, args.mode, "check");
    const input = "--run=" + inputFile("run", args.run);
    if (mode === "repeat") return ["repeat", input, out];
    return ["verify", input, ...mode === "deep" ? ["--deep"] : []];
  }
  const source = inputFile("source", args.source);
  const task = one(TASKS, args.task, "run");
  const spec = /\.json$/i.test(source);
  if (task === "intent") {
    if (!spec || Object.keys(args).some((k) => !["source", "task"].includes(k))) {
      throw new Error("\u52A8\u4F5C\u590D\u6838\u53EA\u6536 source \u548C task\uFF0C\u8BF7\u628A input \u548C\u9884\u671F\u547D\u4E2D\u5199\u5165 JSON");
    }
    return ["intent", "--job=" + source, out];
  }
  if (task === "batch" || task === "batchAnalyze") {
    if (!spec || Object.keys(args).some((k) => !["source", "task"].includes(k))) {
      throw new Error("\u6279\u91CF\u4EFB\u52A1\u53EA\u6536 source \u548C task\uFF0C\u6240\u6709\u53C2\u6570\u8BF7\u5199\u5165\u6279\u91CF JSON");
    }
    return ["batch", "--job=" + source, out, ...task === "batchAnalyze" ? ["--analysis"] : []];
  }
  const result = [task, (spec ? "--job=" : "--input=") + source, out];
  if (args.reference !== void 0) {
    if (spec) throw new Error("JSON \u4EFB\u52A1\u8BF7\u5728\u6587\u4EF6\u4E2D\u6307\u5B9A reference\uFF0C\u4EE5\u514D\u8986\u76D6\u7AD9\u59FF\u5E27\u53F7\u6216\u624B\u5DE5\u6807\u5B9A");
    result.push("--reference=" + inputFile("reference", args.reference));
  }
  if (args.mode !== void 0) result.push("--mode=" + one(MODES, args.mode, "attack"));
  for (const k of ["end", "height", "count", "cellHeight"]) {
    const n = args[k];
    if (n === void 0) continue;
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || k !== "end" && !Number.isInteger(n) || k === "count" && n % 6 !== 0 || (k === "height" || k === "cellHeight") && (n < 24 || n > 2048)) throw new Error("\u65E0\u6548\u53C2\u6570 " + k);
    result.push("--" + (k === "cellHeight" ? "cell-height" : k) + "=" + n);
  }
  return result;
}
function nodePath() {
  const custom = process.env.DSH_SPRITE_NODE?.trim();
  if (custom) return inputFile("DSH_SPRITE_NODE", custom);
  const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
  if (/^node(?:\.exe)?$/i.test(path6.basename(process.execPath)) && !process.versions.electron && (major > 22 || major === 22 && minor >= 14)) return process.execPath;
  if (process.platform === "win32") {
    const candidate = path6.join(process.env.ProgramFiles || "C:\\Program Files", "nodejs", "node.exe");
    if (existsSync5(candidate)) return candidate;
  }
  return "node";
}
function compact(row) {
  if (typeof row.out === "string" && typeof row.sheet === "string" && typeof row.meta === "string") {
    return { ...row, sheet: path6.join(row.out, row.sheet), meta: path6.join(row.out, row.meta) };
  }
  if (Array.isArray(row.selection) && row.selection.length > 64) {
    const { selection, ...summary } = row;
    return { ...summary, selectionFile: path6.join(String(row.out), "plan.json") };
  }
  return row;
}
function present(row) {
  if (!Array.isArray(row.results)) return JSON.stringify(compact(row));
  const results = row.results.slice(0, 8).map(compact);
  return JSON.stringify({
    ...row,
    results,
    omitted: row.results.length - results.length,
    summary: path6.join(String(row.out), "batch.json")
  });
}
function err(code, stdout, stderr, fallback) {
  let message = stderr || fallback;
  try {
    const r = JSON.parse(stdout || stderr);
    if (Array.isArray(r.results)) return new Error("\u6279\u91CF\u5B58\u5728\u5931\u8D25\u9879 " + present(r));
    if (r.comparison) return new Error("\u590D\u8DD1\u4E0D\u4E00\u81F4 " + JSON.stringify(r));
    message = [r.code, r.message, r.out].filter(Boolean).join(" ");
  } catch {
  }
  const hint = /sharp|@img\//i.test(message) ? "\uFF0C\u6838\u5BF9 sharp \u53CA\u5F53\u524D\u5E73\u53F0\u7684\u53EF\u9009\u4F9D\u8D56" : /ENOENT|not found/i.test(message) ? "\uFF0C\u6838\u5BF9 Node\u3001FFmpeg\u3001ffprobe \u53CA\u8F93\u5165\u6587\u4EF6" : "";
  return new Error("\u5E8F\u5217\u5E27\u4EFB\u52A1\u5931\u8D25 (" + code + ")" + hint + " " + message.slice(0, 850));
}
function createRunner(assetDir, dshHome) {
  let stopped = false;
  let cancel;
  return {
    async execute(op, args, exec) {
      if (stopped) throw new Error("\u63D2\u4EF6\u5DF2\u505C\u6B62");
      if (exec?.signal?.aborted) throw new Error("\u4EFB\u52A1\u5DF2\u53D6\u6D88");
      const extra = Object.keys(args).filter((k) => !Object.hasOwn(fields[op], k));
      if (extra.length) throw new Error("\u672A\u77E5\u53C2\u6570 " + extra.join(", "));
      if (op === "guide") {
        const topic = one(TOPICS, args.topic, "workflow");
        const file = topic === "params" ? "README.md" : "SKILL.md";
        return readFile(path6.join(assetDir, file), "utf8");
      }
      if (cancel) throw new Error("\u5DF2\u6709\u5E8F\u5217\u5E27\u4EFB\u52A1\u8FD0\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002\u591A\u6761\u7D20\u6750\u53EF\u5408\u5E76\u4E3A batch");
      const argv = command(op, args);
      const env = { ...process.env, DSH_HOME: path6.resolve(dshHome) };
      const bin = process.env.DSH_SPRITE_FFMPEG_DIR?.trim();
      if (bin) {
        const key = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
        env[key] = inputFile("DSH_SPRITE_FFMPEG_DIR", bin) + path6.delimiter + (env[key] || "");
      }
      const node = nodePath();
      return new Promise((resolve, reject) => {
        let interrupted = "";
        let child;
        const stop = (why) => {
          if (interrupted) return;
          interrupted = why;
          if (child.pid && child.exitCode === null && !child.signalCode) killProcessTree(child.pid);
        };
        const abort = () => stop("\u4EFB\u52A1\u5DF2\u53D6\u6D88");
        const signal = exec?.signal;
        child = execFile(
          node,
          [path6.join(assetDir, "cli.mjs"), ...argv],
          { cwd: assetDir, env, encoding: "utf8", windowsHide: true, shell: false, maxBuffer: 8 * 1024 * 1024 },
          (error, stdout, stderr) => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", abort);
            cancel = void 0;
            if (interrupted) return reject(new Error(interrupted));
            if (error) return reject(err(error.code ?? error.signal, stdout, stderr, error.message));
            try {
              resolve(present(JSON.parse(stdout)));
            } catch {
              reject(new Error("\u5E8F\u5217\u5E27\u547D\u4EE4\u672A\u8FD4\u56DE\u5408\u6CD5 JSON"));
            }
          }
        );
        cancel = () => stop("\u63D2\u4EF6\u5DF2\u505C\u6B62");
        const timer = setTimeout(() => stop("\u5E8F\u5217\u5E27\u4EFB\u52A1\u8D85\u65F6\uFF0C\u5DF2\u4FDD\u7559\u8F93\u51FA\u76EE\u5F55"), limits[op] - 1500);
        signal?.addEventListener("abort", abort, { once: true });
      });
    },
    stop() {
      if (stopped) return;
      stopped = true;
      cancel?.();
    }
  };
}

// src/sprite-t0143/tools.ts
function buildT0143Tools(service) {
  const tool = (op, description, required = []) => ({
    name: "sprite_t0143_" + op,
    description,
    parameters: { type: "object", properties: fields[op], required, additionalProperties: false },
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: String(value) }]
    },
    timeoutMs: limits[op],
    execute: (args = {}, exec) => service.execute(op, args, exec)
  });
  return [
    tool("guide", "\u6309\u9700\u8BFB\u5E8F\u5217\u5E27\u6D41\u6C34\u7EBF\u7528\u6CD5\uFF0Cparams \u67E5\u4EFB\u52A1\u5B57\u6BB5\u548C\u6392\u9519\u3002"),
    tool("doctor", "\u68C0\u67E5 Node\u3001sharp\u3001FFmpeg\u3001ffprobe \u548C\u8F93\u51FA\u6839\u76EE\u5F55\u3002"),
    tool("run", "\u7EFF\u5E55\u81EA\u52A8\u9009\u5E27\u3001\u62A0\u56FE\u3001\u6807\u5B9A\u5E76\u51FA 24 fps \u7CBE\u7075\u56FE\u3002\u9ED8\u8BA4 run\u3002\u96BE\u5E27\u5148\u7528 analyze \u548C JSON \u5185 refine.diff \u68C0\u67E5\u900F\u660E\u5EA6\uFF0C\u6309\u9700\u4FDD\u62A4\u94F6\u4E1D\u3001\u6750\u8D28\u4E0E\u8FD0\u52A8\u978B\u5E95\u3002\u52A8\u4F5C\u590D\u6838\u7528 task=intent \u548C\u4EFB\u52A1 JSON\uFF0C\u5019\u9009\u4E0D\u81EA\u52A8\u5220\u5E27\u3002\u8BE6\u89C1 sprite_t0143_guide\u3002", ["source"]),
    tool("verify", "\u6838\u9A8C\u6563\u5E27\u4E0E\u56FE\u96C6\u3002\u9ED8\u8BA4 check\uFF0Cdeep \u91CD\u91C7\u6837\uFF0Crepeat \u53E6\u5B58\u590D\u8DD1\u5E76\u6BD4\u5BF9\u3002", ["run"])
  ];
}

// src/sprite-t0143/start.ts
function startT0143(ctx, deps) {
  const here = path7.dirname(fileURLToPath2(import.meta.url));
  const root = path7.resolve(here, path7.basename(here) === "bundle" ? "../.." : "../../..");
  const service = createRunner(deps.assetDir ?? path7.join(root, "assets", "sprite-t0143"), deps.dshHome);
  const probe = {};
  const releases = [];
  let stopped = false;
  let toolsRegistered = false;
  let toolTimer;
  const table = buildT0143Tools(service);
  const logFailure = () => {
    try {
      deps.log("\u81EA\u52A8\u5E8F\u5217\u5E27\u5DE5\u5177\u6302\u8F7D\u5F02\u5E38", probe);
    } catch {
    }
  };
  const tryToolsOnce = () => {
    if (toolsRegistered || stopped) return toolsRegistered;
    try {
      const tools = ctx.get?.("tools", true);
      if (typeof tools?.register === "function") {
        const failed = [];
        for (const tool of table) {
          try {
            const release = tools.register(tool);
            if (typeof release === "function") releases.push(release);
          } catch (e) {
            failed.push(tool.name + " " + String(e).slice(0, 100));
          }
        }
        toolsRegistered = true;
        probe.tools = failed.length ? "failed: " + failed.join(", ") : "registered(" + table.length + ")";
        return true;
      }
      if (probe.tools === void 0) probe.tools = "no-tools";
      return false;
    } catch (e) {
      probe.tools = "threw: " + String(e).slice(0, 140);
      return false;
    }
  };
  tryToolsOnce();
  if (!toolsRegistered) {
    let attempts = 0;
    try {
      toolTimer = setInterval(() => {
        attempts += 1;
        if (stopped || toolsRegistered) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          return;
        }
        if (tryToolsOnce()) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          return;
        }
        if (attempts >= 60) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          probe.tools = (probe.tools ?? "none") + " (poll gave up after " + attempts + ")";
          logFailure();
        }
      }, 500);
      toolTimer.unref?.();
    } catch (e) {
      probe["pollThrew:tools"] = String(e).slice(0, 160);
    }
  }
  if (toolsRegistered && !(probe.tools ?? "").startsWith("registered")) logFailure();
  return { probe, stop() {
    if (stopped) return;
    stopped = true;
    if (toolTimer !== void 0) {
      clearInterval(toolTimer);
      toolTimer = void 0;
    }
    try {
      service.stop();
    } catch {
    }
    for (const release of releases.reverse()) {
      try {
        void Promise.resolve(release()).catch(() => void 0);
      } catch {
      }
    }
  } };
}

// src/jyc-motion/start.ts
import path9 from "node:path";
import { fileURLToPath as fileURLToPath3 } from "node:url";

// src/jyc-motion/service.ts
import { execFile as execFile2 } from "node:child_process";
import { copyFileSync, existsSync as existsSync6, linkSync, mkdirSync as mkdirSync3, readFileSync as readFileSync5, readdirSync as readdirSync3, statSync as statSync3 } from "node:fs";
import path8 from "node:path";

// src/jyc-motion/types.ts
var TOPICS2 = ["skill", "commands", "production", "measurement", "viewer", "cases", "idle", "wardrobe", "film", "film-player", "film-strands", "film-contacts", "take"];
var COMMANDS = [
  "help",
  "doctor",
  "inventory",
  "baseline",
  "manifest",
  "check",
  "survey",
  "sample",
  "preflight",
  "build",
  "export",
  "measure",
  "inspect",
  "regions",
  "review",
  "viewer",
  "viewer-check",
  "optimize",
  "restore",
  "replay",
  "bench",
  "verify",
  "deliver",
  "audit",
  "skin",
  "film",
  "take"
];
var TOPIC_FILES = {
  skill: "SKILL.md",
  commands: "references/commands.md",
  production: "references/production.md",
  measurement: "references/measurement.md",
  viewer: "references/viewer.md",
  cases: "references/cases.md",
  idle: "references/idle.md",
  wardrobe: "references/wardrobe.md",
  take: "references/take.md",
  film: "references/film.md",
  "film-player": "references/film-player.md",
  "film-strands": "references/film-strands.md",
  "film-contacts": "references/film-contacts.tsv"
};
var fields2 = {
  guide: {
    topic: { type: "string", enum: TOPICS2, description: "skill=\u603B\u64CD\u4F5C\u5361\uFF08\u9ED8\u8BA4\uFF09\uFF1B\u5176\u4F59\u4E3A jyc-motion/references \u5BF9\u5E94\u53C2\u8003" }
  },
  run: {
    command: { type: "string", enum: COMMANDS, description: "motion.cjs \u5B50\u547D\u4EE4\uFF0C\u5982 help / doctor / check / sample / build / verify / viewer / skin / film" },
    args: { type: "array", items: { type: "string" }, description: "\u6309\u547D\u4EE4\u53C2\u8003\u9010\u4E2A\u4F20\u5165\u7684\u53C2\u6570\uFF08\u4E0D\u7ECF\u8FC7 shell\uFF09" },
    project: { type: "string", description: "JYC_PROJECT \u5DE5\u4F5C\u6839\u7EDD\u5BF9\u8DEF\u5F84\uFF1B\u4E0D\u4F20\u5219\u7528 DSH_HOME \u4E0B\u81EA\u52A8\u4ECE\u63D2\u4EF6\u8D44\u4EA7\u51C6\u5907\u7684\u53EF\u5199\u5DE5\u4F5C\u526F\u672C" },
    rawRoot: { type: "string", description: "\u53EF\u9009\uFF1AJYC_RAW\uFF0C\u89D2\u8272\u539F\u59CB\u8D44\u4EA7\u6839\u7EDD\u5BF9\u8DEF\u5F84" }
  }
};
var limits2 = { guide: 15e3, run: 9e5 };

// src/jyc-motion/service.ts
function one2(list, key, fallback) {
  if (key === void 0) return fallback;
  if (typeof key === "string" && list.includes(key)) return key;
  throw new Error("\u53EF\u7528\u503C\u4E3A " + list.join(" / "));
}
function inputFile2(key, value) {
  if (typeof value !== "string" || !path8.isAbsolute(value) || value.includes("\0") || process.platform === "win32" && !/^[A-Za-z]:[\\/]/.test(value)) {
    throw new Error(key + " \u9700\u8981\u672C\u5730\u7EDD\u5BF9\u8DEF\u5F84");
  }
  return path8.normalize(value);
}
function nodePath2() {
  for (const key of ["DSH_JYC_NODE", "DSH_SPRITE_NODE"]) {
    const v = process.env[key]?.trim();
    if (v) return inputFile2(key, v);
  }
  const [major = 0] = process.versions.node.split(".").map(Number);
  if (/^node(?:\.exe)?$/i.test(path8.basename(process.execPath)) && !process.versions.electron && major >= 24) {
    return process.execPath;
  }
  const candidates = [
    path8.join(process.env.USERPROFILE || "", ".dsh", "dsh-runtimes", "dsh-primary-runtime", "dependencies", "node", "bin", "node.exe"),
    path8.join(process.env.ProgramFiles || "C:\\Program Files", "nodejs", "node.exe")
  ];
  for (const c of candidates) {
    try {
      if (c !== "" && existsSync6(c)) return c;
    } catch {
    }
  }
  return "node";
}
var SKIP_TOP = /* @__PURE__ */ new Set(["work", "deliveries", "releases"]);
var SKIP_ANY = /* @__PURE__ */ new Set(["__pycache__", ".git", "node_modules"]);
function seed(src, dst, top = false) {
  mkdirSync3(dst, { recursive: true });
  for (const entry of readdirSync3(src, { withFileTypes: true })) {
    if (entry.isDirectory() && (SKIP_ANY.has(entry.name) || top && SKIP_TOP.has(entry.name))) continue;
    const s = path8.join(src, entry.name);
    const d = path8.join(dst, entry.name);
    if (entry.isDirectory()) seed(s, d, false);
    else if (entry.isFile()) {
      if (existsSync6(d)) continue;
      try {
        linkSync(s, d);
      } catch {
        copyFileSync(s, d);
      }
    }
  }
}
function ensureProject(assetRoot, dshHome) {
  let tag = "a3";
  try {
    const manifest = JSON.parse(readFileSync5(path8.join(assetRoot, "manifest.json"), "utf8"));
    tag = String(manifest.version ?? "a3").replace(/[^A-Za-z0-9._-]+/g, "_");
  } catch {
  }
  const dest = path8.join(path8.resolve(dshHome), "storages", "dsh-dev-kit-dafeiyu", "jyc-motion", "project-" + tag);
  const ready = existsSync6(path8.join(dest, "manifest.json")) && existsSync6(path8.join(dest, "examples")) && existsSync6(path8.join(dest, "projects")) && existsSync6(path8.join(dest, "checks")) && existsSync6(path8.join(dest, "jyc-motion"));
  if (!ready) seed(assetRoot, dest, true);
  return dest;
}
function createMotionRunner(assetRoot, dshHome) {
  let stopped = false;
  let cancel;
  const cli = path8.join(assetRoot, "jyc-motion", "scripts", "motion.cjs");
  return {
    async execute(op, args = {}, exec) {
      if (stopped) throw new Error("\u63D2\u4EF6\u5DF2\u505C\u6B62");
      if (exec?.signal?.aborted) throw new Error("\u4EFB\u52A1\u5DF2\u53D6\u6D88");
      const extra = Object.keys(args).filter((k) => !Object.hasOwn(fields2[op], k));
      if (extra.length) throw new Error("\u672A\u77E5\u53C2\u6570 " + extra.join(", "));
      if (op === "guide") {
        const topic = one2(TOPICS2, args.topic, "skill");
        return readFileSync5(path8.join(assetRoot, "jyc-motion", TOPIC_FILES[topic]), "utf8");
      }
      if (typeof args.command !== "string" || !COMMANDS.includes(args.command)) {
        throw new Error("command \u5FC5\u987B\u662F " + COMMANDS.join(" / "));
      }
      const command2 = args.command;
      const rawArgs = args.args === void 0 ? [] : args.args;
      if (!Array.isArray(rawArgs) || rawArgs.some((x) => typeof x !== "string" || x.includes("\0"))) {
        throw new Error("args \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6570\u7EC4");
      }
      let project;
      if (args.project !== void 0) {
        project = inputFile2("project", args.project);
        if (!existsSync6(project) || !statSync3(project).isDirectory()) throw new Error("project \u76EE\u5F55\u4E0D\u5B58\u5728: " + project);
      } else {
        project = ensureProject(assetRoot, dshHome);
      }
      if (!existsSync6(cli)) throw new Error("\u7F3A\u5C11\u9AA8\u9ABC\u52A8\u753B\u5165\u53E3: " + cli);
      if (cancel) throw new Error("\u5DF2\u6709\u9AA8\u9ABC\u52A8\u753B\u4EFB\u52A1\u8FD0\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
      const env = {
        ...process.env,
        JYC_PROJECT: project,
        PYTHONDONTWRITEBYTECODE: "1",
        PYTHONUTF8: "1"
      };
      if (args.rawRoot !== void 0) env.JYC_RAW = inputFile2("rawRoot", args.rawRoot);
      const node = nodePath2();
      return new Promise((resolve, reject) => {
        let interrupted = "";
        let child;
        const stop = (why) => {
          if (interrupted) return;
          interrupted = why;
          if (child?.pid && child.exitCode === null && !child.signalCode) killProcessTree(child.pid);
        };
        const abort = () => stop("\u4EFB\u52A1\u5DF2\u53D6\u6D88");
        const signal = exec?.signal;
        const timer = setTimeout(() => stop("\u9AA8\u9ABC\u52A8\u753B\u4EFB\u52A1\u8D85\u65F6\uFF0C\u5DF2\u4FDD\u7559\u8F93\u51FA\u76EE\u5F55"), limits2.run - 1500);
        child = execFile2(node, [cli, command2, ...rawArgs], {
          cwd: project,
          env,
          encoding: "utf8",
          windowsHide: true,
          shell: false,
          maxBuffer: 64 * 1024 * 1024
        }, (error, stdout, stderr) => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
          cancel = void 0;
          if (interrupted) return reject(new Error(interrupted));
          if (error) {
            const out = String(stdout ?? "").trim();
            const errOut = String(stderr ?? "").trim();
            const msg = [errOut, out].filter(Boolean).join("\n") || String(error.message);
            return reject(new Error("\u9AA8\u9ABC\u52A8\u753B\u547D\u4EE4\u5931\u8D25 (" + String(error.code ?? "exit") + ")\uFF1A" + msg.slice(-1800)));
          }
          const trim = (s, n) => s.length > n ? s.slice(0, n) + "\u2026[\u622A\u65AD\uFF0C\u5171 " + s.length + " \u5B57\u7B26]" : s;
          resolve(JSON.stringify({
            ok: true,
            command: command2,
            args: rawArgs,
            projectRoot: project,
            stdout: trim(String(stdout ?? ""), 12e3),
            stderr: trim(String(stderr ?? ""), 4e3)
          }));
        });
        cancel = () => stop("\u63D2\u4EF6\u5DF2\u505C\u6B62");
        signal?.addEventListener("abort", abort, { once: true });
      });
    },
    stop() {
      if (stopped) return;
      stopped = true;
      cancel?.();
    }
  };
}

// src/jyc-motion/tools.ts
function buildJycMotionTools(service) {
  const tool = (op, description, required = []) => ({
    name: "jyc_motion_" + op,
    description,
    parameters: { type: "object", properties: fields2[op], required, additionalProperties: false },
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: String(value) }]
    },
    timeoutMs: limits2[op],
    execute: (args = {}, exec) => service.execute(op, args, exec)
  });
  return [
    tool("guide", "\u6309\u9700\u8BFB jyc-motion \u6280\u80FD\u4E0E\u53C2\u8003\u3002\u65E5\u5E38\u751F\u4EA7\u9ED8\u8BA4\u8D70\u539F\u89C6\u9891\u62A0\u56FE\u3001\u8865\u56FE\u4E0E\u9AA8\u9ABC\u6D41\u7A0B\uFF0C\u89C1 skill\u3001production \u548C film\u3002\u660E\u786E\u8981\u6C42\u4F4E\u6210\u672C\u515C\u5E95\u6216\u6A21\u677F\u8BD5\u88C5\u65F6\u4F7F\u7528 topic=take\u3002"),
    tool("run", "\u8FD0\u884C jyc-motion \u9AA8\u9ABC\u52A8\u753B CLI\u3002\u65E5\u5E38\u4F7F\u7528 sample/build/verify/viewer\uFF0C\u9F99\u94E0\u89C6\u9891\u7528 film\u3002take \u4EC5\u4F9B\u660E\u786E\u8981\u6C42\u7684\u4F4E\u6210\u672C\u515C\u5E95\u3001\u52A8\u4F5C\u8868\u4E0E\u8BD5\u88C5\u3002args \u6309 guide \u4F20\u3002\u4E0D\u5E26 project \u65F6\u81EA\u52A8\u5728 DSH_HOME \u4E0B\u51C6\u5907\u6309\u7248\u672C\u9694\u79BB\u7684\u53EF\u5199\u5DE5\u4F5C\u526F\u672C\u3002", ["command"])
  ];
}

// src/jyc-motion/start.ts
function startJycMotion(ctx, deps) {
  const here = path9.dirname(fileURLToPath3(import.meta.url));
  const root = path9.resolve(here, path9.basename(here) === "bundle" ? "../.." : "../../..");
  const service = createMotionRunner(deps.assetDir ?? path9.join(root, "assets", "jyc-motion-t0147"), deps.dshHome);
  const probe = {};
  const releases = [];
  let stopped = false;
  let toolsRegistered = false;
  let toolTimer;
  const table = buildJycMotionTools(service);
  const tryToolsOnce = () => {
    if (toolsRegistered || stopped) return toolsRegistered;
    try {
      const tools = ctx.get?.("tools", true);
      if (typeof tools?.register === "function") {
        const failed = [];
        for (const tool of table) {
          try {
            const release = tools.register(tool);
            if (typeof release === "function") releases.push(release);
          } catch (e) {
            failed.push(tool.name + " " + String(e).slice(0, 100));
          }
        }
        toolsRegistered = true;
        probe.tools = failed.length ? "failed: " + failed.join(", ") : "registered(" + table.length + ")";
        return true;
      }
      if (probe.tools === void 0) probe.tools = "no-tools";
      return false;
    } catch (e) {
      probe.tools = "threw: " + String(e).slice(0, 140);
      return false;
    }
  };
  tryToolsOnce();
  if (!toolsRegistered) {
    let attempts = 0;
    try {
      toolTimer = setInterval(() => {
        attempts += 1;
        if (stopped || toolsRegistered) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          return;
        }
        if (tryToolsOnce()) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          return;
        }
        if (attempts >= 60) {
          if (toolTimer !== void 0) clearInterval(toolTimer);
          probe.tools = (probe.tools ?? "none") + " (poll gave up after " + attempts + ")";
          try {
            deps.log("\u9AA8\u9ABC\u52A8\u753B\u5DE5\u5177\u6302\u8F7D\u5F02\u5E38", probe);
          } catch {
          }
        }
      }, 500);
      toolTimer.unref?.();
    } catch (e) {
      probe["pollThrew:tools"] = String(e).slice(0, 160);
    }
  }
  return {
    probe,
    stop() {
      if (stopped) return;
      stopped = true;
      if (toolTimer !== void 0) {
        clearInterval(toolTimer);
        toolTimer = void 0;
      }
      try {
        service.stop();
      } catch {
      }
      for (const release of releases.reverse()) {
        try {
          void Promise.resolve(release()).catch(() => void 0);
        } catch {
        }
      }
    }
  };
}

// src/index.ts
function resolveDshHome(env = process.env) {
  const explicit = (env.DSH_HOME ?? "").trim();
  if (explicit !== "") return explicit;
  const home = (env.USERPROFILE ?? env.HOME ?? "").trim();
  return home === "" ? path10.join(".") : path10.join(home, ".dsh");
}
function apply(ctx) {
  const log = (message, fields3) => {
    try {
      console.log(`[dev-kit] ${message}`, fields3 ?? "");
    } catch {
    }
  };
  let handle;
  try {
    handle = startSprite(ctx, { dshHome: resolveDshHome(process.env), log });
    log("\u5E8F\u5217\u5E27\u5DE5\u5177\u5DF2\u63A5\u7EBF", { probe: JSON.stringify(handle.probe) });
  } catch (error) {
    handle = void 0;
    log("\u5E8F\u5217\u5E27\u5DE5\u5177\u8D77\u4E0D\u6765\uFF08\u4E0D\u5F71\u54CD\u5176\u5B83\u63D2\u4EF6\uFF09", {
      message: String(error?.message ?? error).slice(0, 200)
    });
  }
  let pipeline;
  try {
    pipeline = startT0143(ctx, { dshHome: resolveDshHome(), log });
    log("\u81EA\u52A8\u5E8F\u5217\u5E27\u5DE5\u5177\u63A5\u7EBF", pipeline.probe);
  } catch (error) {
    log("\u81EA\u52A8\u5E8F\u5217\u5E27\u5DE5\u5177\u672A\u6302\u8F7D", { message: String(error).slice(0, 200) });
  }
  let motion;
  try {
    motion = startJycMotion(ctx, { dshHome: resolveDshHome(), log });
    log("\u9AA8\u9ABC\u52A8\u753B\u5DE5\u5177\u63A5\u7EBF", motion.probe);
  } catch (error) {
    log("\u9AA8\u9ABC\u52A8\u753B\u5DE5\u5177\u672A\u6302\u8F7D", { message: String(error).slice(0, 200) });
  }
  const stop = () => {
    try {
      pipeline?.stop();
    } catch {
    }
    try {
      motion?.stop();
    } catch {
    }
    try {
      handle?.stop();
    } catch {
    }
  };
  try {
    if (typeof ctx.effect === "function") {
      ctx.effect(() => stop);
    } else if (typeof ctx.on === "function") {
      ctx.on("dispose", stop);
    }
  } catch {
  }
}
export {
  apply,
  resolveDshHome
};
