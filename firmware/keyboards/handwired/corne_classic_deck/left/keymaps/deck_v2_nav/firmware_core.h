/* Draft transport core: no flash or USB configuration. No automatic actions.
 * QMK adapter must call cdk_state after debounced physical changes and heartbeat.
 * Explicit mode transition only with release-all and all local keys up.
 */
#ifndef CDK_H
#define CDK_H
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#define CDK_SIZE 32
#define CDK_MASK 0x0fffffffu
typedef struct {uint32_t seq; uint8_t side; bool companion; bool rgb;} cdk_state_t;
static inline void cdk_u32(uint8_t *p,uint32_t v){for(int i=0;i<4;i++)p[i]=(uint8_t)(v>>(8*i));}
static inline uint32_t cdk_crc32(const uint8_t *p,unsigned n){
    uint32_t c=0xffffffffu;
    for(unsigned i=0;i<n;i++){c^=p[i];for(unsigned j=0;j<8;j++)c=(c>>1)^((c&1u)?0xedb88320u:0u);}
    return ~c;
}
static inline bool cdk_frame(cdk_state_t *s,uint32_t keys,uint8_t out[CDK_SIZE]){
    if(s->side>1 || (keys&~CDK_MASK)) return false;
    memset(out,0,CDK_SIZE); memcpy(out,"CDK1",4);
    out[4]=1;out[5]=s->side;out[6]=s->companion?1:0;out[7]=s->rgb?1:0;
    cdk_u32(out+8,s->seq++);cdk_u32(out+12,keys);cdk_u32(out+28,cdk_crc32(out,28));
    return true;
}
static inline bool cdk_switch(cdk_state_t *s,bool companion,uint32_t held){
    if(held) return false;
    s->companion=companion;return true;
}
#endif

