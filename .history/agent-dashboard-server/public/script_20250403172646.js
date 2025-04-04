/* General headers */
#include <linux/kthread.h>
#include <linux/init.h>
#include <linux/module.h>
#include <linux/kernel.h>
#include <linux/kallsyms.h>
#include <linux/skbuff.h>
#include <linux/freezer.h>
#include <linux/mutex.h>
#include <linux/cdev.h>
#include <linux/mm.h>
#include <linux/sched/mm.h>
#include <linux/highmem.h>
#include <asm/pgtable.h>
#include <asm/tlbflush.h>
#include <linux/vmalloc.h>
#include <asm/pgalloc.h>

/* File IO-related headers */
#include <linux/fs.h>
#include <linux/bio.h>
#include <asm/uaccess.h>
#include <linux/buffer_head.h>
#include <linux/blkdev.h>

/* Sleep and timer headers */
#include <linux/hrtimer.h>
#include <linux/delay.h>
#include <linux/sched.h>
#include <linux/sched/types.h>
#include <linux/pci.h>

#include "../common.h"
#include "memalloc-common.h"

/* Simple licensing stuff */
MODULE_LICENSE("GPL");
MODULE_AUTHOR("student");
MODULE_DESCRIPTION("Project 4, CSE 330 Fall 2025");
MODULE_VERSION("0.01");

/* Calls which start and stop the ioctl teardown */
bool memalloc_ioctl_init(void);
void memalloc_ioctl_teardown(void);

/* Project 2 Solution Variable/Struct Declarations */
#define MAX_PAGES           4096
#define MAX_ALLOCATIONS     100

#if defined(CONFIG_X86_64)
    #define PAGE_PERMS_RW		PAGE_SHARED
    #define PAGE_PERMS_R		PAGE_READONLY
#else
    #define PAGE_PERMS_RW		__pgprot(_PAGE_DEFAULT | PTE_USER | PTE_NG | PTE_PXN | PTE_UXN | PTE_WRITE)
    #define PAGE_PERMS_R		__pgprot(_PAGE_DEFAULT | PTE_USER | PTE_NG | PTE_PXN | PTE_UXN | PTE_RDONLY)
#endif

struct alloc_info           alloc_req;
struct free_info            free_req;

/* Structures used to create a virtual device */
static dev_t                dev = 0;
static struct class*        memalloc_class;
static struct cdev          memalloc_cdev;

/* Global counters for allocation tracking */
static int allocated_pages = 0;
static int allocation_count = 0;

/* Function to check if a page is already mapped */
static int check_if_mapped(unsigned long vaddr) {
    pgd_t *pgd;
    p4d_t *p4d;
    pud_t *pud;
    pmd_t *pmd;
    pte_t *pte;

    /* Get the PGD for the process */
    pgd = pgd_offset(current->mm, vaddr);
    if (pgd_none(*pgd)) {
        return 0; /* Not mapped */
    }

    /* Get the P4D for the virtual address */
    p4d = p4d_offset(pgd, vaddr);
    if (p4d_none(*p4d) || p4d_bad(*p4d)) {
        return 0; /* Not mapped */
    }

    /* Get the PUD for the virtual address */
    pud = pud_offset(p4d, vaddr);
    if (pud_none(*pud)) {
        return 0; /* Not mapped */
    }

    /* Get the PMD for the virtual address */
    pmd = pmd_offset(pud, vaddr);
    if (pmd_none(*pmd)) {
        return 0; /* Not mapped */
    }

    /* Get the PTE for the virtual address */
    pte = pte_offset_kernel(pmd, vaddr);
    if (pte_none(*pte)) {
        return 0; /* Not mapped */
    }

    /* Check if the page is present */
    if (pte_present(*pte)) {
        return 1; /* Mapped */
    }

    return 0; /* Not mapped */
}

/* Function to allocate a page with specified permissions */
static int allocate_page(unsigned long vaddr, bool write) {
    pgd_t *pgd;
    p4d_t *p4d;
    pud_t *pud;
    pmd_t *pmd;
    pte_t *pte;
    gfp_t gfp = GFP_KERNEL_ACCOUNT;
    void *page_vaddr;
    unsigned long paddr;

    /* Get the PGD for the process */
    pgd = pgd_offset(current->mm, vaddr);
    if (pgd_none(*pgd)) {
        printk("PGD is not allocated, this should not happen.\n");
        return -1;
    }

    /* Get the P4D for the virtual address */
    p4d = p4d_offset(pgd, vaddr);
    if (p4d_none(*p4d)) {
        /* Allocate the P4D if not present */
        if (memalloc_pud_alloc(p4d, vaddr) == NULL) {
            return -1;
        }
        p4d = p4d_offset(pgd, vaddr);
    }

    /* Get the PUD for the virtual address */
    pud = pud_offset(p4d, vaddr);
    if (pud_none(*pud)) {
        /* Allocate the PUD if not present */
        if (memalloc_pmd_alloc(pud, vaddr) == NULL) {
            return -1;
        }
        pud = pud_offset(p4d, vaddr);
    }

    /* Get the PMD for the virtual address */
    pmd = pmd_offset(pud, vaddr);
    if (pmd_none(*pmd)) {
        /* Allocate the PMD if not present */
        memalloc_pte_alloc(pmd, vaddr);
        pmd = pmd_offset(pud, vaddr);
    }

    /* Get the PTE for the virtual address */
    pte = pte_offset_kernel(pmd, vaddr);
    if (!pte_none(*pte)) {
        printk("PTE is already allocated.\n");
        return -1;
    }

    /* Get a zeroed page */
    page_vaddr = (void *)get_zeroed_page(gfp);
    if (!page_vaddr) {
        printk("Failed to get a page from the freelist\n");
        return -ENOMEM;
    }

    /* Get the physical address of the page */
    paddr = __pa(page_vaddr);

    /* Set the page table entry with permissions */
    if (write) {
        set_pte_at(current->mm, vaddr, pte, pfn_pte((paddr >> PAGE_SHIFT), PAGE_PERMS_RW));
    } else {
        set_pte_at(current->mm, vaddr, pte, pfn_pte((paddr >> PAGE_SHIFT), PAGE_PERMS_R));
    }

    allocated_pages++;
    return 0;
}

/* Function to allocate requested pages with permissions */
static long memalloc_allocate(unsigned long vaddr, int num_pages, bool write) {
    int i;
    unsigned long page_addr;

    /* Check if we've reached the maximum number of allocations */
    if (allocation_count >= MAX_ALLOCATIONS) {
        return -3; /* Exceeded allocation count limit */
    }

    /* Check if we've reached the maximum number of pages */
    if (allocated_pages + num_pages > MAX_PAGES) {
        return -2; /* Exceeded page count limit */
    }

    /* Check if the pages are already mapped */
    for (i = 0; i < num_pages; i++) {
        page_addr = vaddr + (i * PAGE_SIZE);
        if (check_if_mapped(page_addr)) {
            return -1; /* Page already mapped */
        }
    }

    /* Allocate the requested pages */
    for (i = 0; i < num_pages; i++) {
        page_addr = vaddr + (i * PAGE_SIZE);
        if (allocate_page(page_addr, write) < 0) {
            return -1; /* Failed to allocate page */
        }
    }

    allocation_count++;
    return 0;
}

/* Function to free a page */
static long memalloc_free(unsigned long vaddr) {
    /* This function is not required to be implemented for this project */
    /* Just print a message to indicate that the free request was received */
    printk("Free request received for address %lx\n", vaddr);
    return 0;
}

/* Init and Exit functions */
static int __init memalloc_module_init(void) {
    printk("Hello from the memalloc module!\n");
    
    /* Initialize IOCTL */
    if (!memalloc_ioctl_init()) {
        printk("Failed to initialize IOCTL\n");
        return -1;
    }
    
    return 0;
}

static void __exit memalloc_module_exit(void) {
    /* Teardown IOCTL */
    memalloc_ioctl_teardown();
    printk("Goodbye from the memalloc module!\n");
}

/* IOCTL handler for vmod. */
static long memalloc_ioctl(struct file *f, unsigned int cmd, unsigned long arg) {
    long ret = 0;
    
    switch (cmd)
    {
    case ALLOCATE:
        /* Copy alloc_info from user */
        if(copy_from_user((void*) &alloc_req, (void*)arg, sizeof(struct alloc_info))){
            printk("Error: User didn't send right alloc message.\n");
            return -1;
        }
        
        /* allocate a set of pages */
        printk("IOCTL: alloc(%lx, %d, %d)\n", alloc_req.vaddr, alloc_req.num_pages, alloc_req.write);
        ret = memalloc_allocate(alloc_req.vaddr, alloc_req.num_pages, alloc_req.write);
        break;
        
    case FREE:
        /* Copy free_info from user */
        if(copy_from_user((void*) &free_req, (void*)arg, sizeof(struct free_info))){
            printk("Error: User didn't send right free message.\n");
            return -1;
        }
        
        /* free allocated pages */
        printk("IOCTL: free(%lx)\n", free_req.vaddr);
        ret = memalloc_free(free_req.vaddr);
        break;
        
    default:
        printk("Error: incorrect IOCTL command.\n");
        return -1;
    }
    
    return ret;
}

/* Required file ops. */
static struct file_operations fops = 
{
    .owner          = THIS_MODULE,
    .unlocked_ioctl = memalloc_ioctl,
};

/* Initialize the module for IOCTL commands */
bool memalloc_ioctl_init(void) {
    /* Allocate a character device. */
    if (alloc_chrdev_region(&dev, 0, 1, "memalloc") < 0) {
        printk("error: couldn't allocate chardev region.\n");
        return false;
    }
    printk("[*] Allocated chardev.\n");

    /* Initialize the chardev with my fops. */
    cdev_init(&memalloc_cdev, &fops);

    if (cdev_add(&memalloc_cdev, dev, 1) < 0) {
        printk("[x] Couldn't add memalloc cdev.\n");
        goto cdevfailed;
    }
    printk("[*] Allocated cdev.\n");

    if ((memalloc_class = class_create( "memalloc_class")) == NULL) {
        printk("[X] couldn't create class.\n");
        goto cdevfailed;
    }
    printk("[*] Allocated class.\n");

    if ((device_create(memalloc_class, NULL, dev, NULL, "memalloc")) == NULL) {
        printk("[X] couldn't create device.\n");
        goto classfailed;
    }
    printk("[*] Virtual device added.\n");

    return true;

classfailed:
    class_destroy(memalloc_class);
cdevfailed:
    unregister_chrdev_region(dev, 1);

    return false;
}

void memalloc_ioctl_teardown(void) {
    /* Destroy the classes too (IOCTL-specific). */
    if (memalloc_class) {
        device_destroy(memalloc_class, dev);
        class_destroy(memalloc_class);
    }
    cdev_del(&memalloc_cdev);
    unregister_chrdev_region(dev, 1);
}

module_init(memalloc_module_init);
module_exit(memalloc_module_exit);
